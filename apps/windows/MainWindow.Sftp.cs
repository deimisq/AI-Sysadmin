using System.IO;
using Renci.SshNet;

namespace AiSysadminDesktop;

public partial class MainWindow
{
    private void CloseSftpBrowser(string sessionId) { if (_sftpBrowsers.TryRemove(sessionId, out var browser)) browser.Dispose(); }

    private readonly SftpTransferJob _sftpTransfers = new();

    private SftpTransferJob.Snapshot StartSftpTransfer(string sessionId, string direction, string directory, string[] names,
        string? conflict = null, bool folders = false)
    {
        var policy = SftpFileTransfer.ParseConflictPolicy(conflict); // Trust boundary: unknown values are rejected.
        if (direction is not ("upload" or "download")) throw new ArgumentException("Dirección de transferencia inválida.");
        if (names.Length > SftpFileTransfer.MaximumBatchFiles)
            throw new ArgumentException($"Una transferencia por lote admite hasta {SftpFileTransfer.MaximumBatchFiles} archivos.");
        var remotes = direction == "download" ? names.Select(name => SftpFileTransfer.Join(directory, name)).ToArray() : Array.Empty<string>();
        if (direction == "download" && (names.Length == 0 || names.Distinct(StringComparer.OrdinalIgnoreCase).Count() != names.Length))
            throw new ArgumentException("Selecciona archivos remotos únicos para descargar.");
        if (!_sshClients.TryGetValue(sessionId, out var source) || !source.IsConnected)
            throw new InvalidOperationException("La sesión SSH está cerrada.");
        return _sftpTransfers.Start(sessionId, direction, async (token, progress) =>
        {
            token.ThrowIfCancellationRequested();
            var chosen = await Dispatcher.InvokeAsync(() =>
            {
                if (_closing || token.IsCancellationRequested) return (paths: Array.Empty<string>(), overwrite: false);
                if (direction == "upload")
                {
                    if (folders)
                    {
                        var uploadFolder = new Microsoft.Win32.OpenFolderDialog
                        {
                            Title = UserLanguage.Text("Subir archivo a ") + directory
                        };
                        return uploadFolder.ShowDialog(this) == true
                            ? (paths: new[] { uploadFolder.FolderName }, overwrite: false)
                            : (paths: Array.Empty<string>(), overwrite: false);
                    }
                    var dialog = new Microsoft.Win32.OpenFileDialog
                    {
                        Title = UserLanguage.Text("Subir archivo a ") + directory,
                        CheckFileExists = true,
                        Multiselect = true
                    };
                    return (paths: dialog.ShowDialog(this) == true ? dialog.FileNames : Array.Empty<string>(), overwrite: false);
                }
                if (names.Length == 1 && !folders)
                {
                    var safeName = new string(names[0].Select(c => Path.GetInvalidFileNameChars().Contains(c) ? '_' : c).ToArray());
                    var save = new Microsoft.Win32.SaveFileDialog
                    {
                        Title = UserLanguage.Text("Descargar archivo"),
                        FileName = safeName,
                        Filter = UserLanguage.Text("Todos los archivos|*.*"),
                        OverwritePrompt = true
                    };
                    var selected = save.ShowDialog(this) == true ? save.FileName : null;
                    return (paths: selected is { } filePath ? new[] { filePath } : Array.Empty<string>(),
                        overwrite: selected != null && File.Exists(selected));
                }
                var folder = new Microsoft.Win32.OpenFolderDialog
                {
                    Title = UserLanguage.Text("Selecciona la carpeta local para los archivos descargados.")
                };
                return folder.ShowDialog(this) == true
                    ? (paths: new[] { folder.FolderName }, overwrite: false)
                    : (paths: Array.Empty<string>(), overwrite: false);
            });
            if (chosen.paths.Length == 0) throw new OperationCanceledException();
            var sources = direction == "upload" ? chosen.paths : names;
            if (sources.Length > SftpFileTransfer.MaximumBatchFiles)
                throw new ArgumentException($"Una transferencia por lote admite hasta {SftpFileTransfer.MaximumBatchFiles} archivos.");
            var localNames = direction == "download"
                ? names.Select(name => new string(name.Select(c => Path.GetInvalidFileNameChars().Contains(c) ? '_' : c).ToArray())).ToArray()
                : Array.Empty<string>();
            _sftpTransfers.SetBatchProgress(sessionId, 0, sources.Length);
            token.ThrowIfCancellationRequested();
            if (!_sshClients.TryGetValue(sessionId, out var current) || current != source || !source.IsConnected)
                throw new InvalidOperationException("La sesión SSH se cerró antes de transferir.");

            using var sftp = new SftpClient(source.ConnectionInfo);
            sftp.OperationTimeout = TimeSpan.FromSeconds(10);
            SshHostTrust.Configure(sftp, source.ConnectionInfo.Host, source.ConnectionInfo.Port, this);
            SshLogin.Connect(sftp);
            token.ThrowIfCancellationRequested();

            void Report(string fileName, int completed, int total, long bytes, long totalBytes)
            {
                _sftpTransfers.SetFileName(sessionId, fileName);
                _sftpTransfers.SetBatchProgress(sessionId, completed, total);
                progress(bytes, totalBytes);
            }

            if (direction == "upload")
            {
                _sftpTransfers.SetSkipped(sessionId, SftpFileTransfer.UploadBatch(sftp, sources, directory, token, Report, policy));
            }
            else if (names.Length == 1 && !folders)
            {
                var attributes = sftp.GetAttributes(remotes[0]);
                if (!attributes.IsRegularFile) throw new IOException("Solo se pueden descargar archivos regulares.");
                _sftpTransfers.SetFileName(sessionId, names[0]);
                SftpFileTransfer.Download(sftp, remotes[0], chosen.paths[0], chosen.overwrite, token,
                    (bytes, totalBytes) => progress(bytes, totalBytes));
                _sftpTransfers.SetBatchProgress(sessionId, 1, 1);
            }
            else
            {
                var batch = remotes.Select((remote, index) => (remote, localNames[index])).ToArray();
                _sftpTransfers.SetSkipped(sessionId, SftpFileTransfer.DownloadBatch(sftp, batch, chosen.paths[0], token, Report, policy));
            }
        });
    }
}
