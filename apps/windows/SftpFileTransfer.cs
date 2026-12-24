using System.IO;
using System.Text.RegularExpressions;
using Renci.SshNet;

namespace AiSysadminDesktop;

public enum SftpConflictPolicy { Cancel, Skip, Overwrite }

public static class SftpFileTransfer
{
    public const int MaximumBatchFiles = 100;

    public static string Join(string directory, string name)
    {
        if (string.IsNullOrWhiteSpace(directory) || directory.Length > 4096 || directory.Contains('\0') ||
            string.IsNullOrEmpty(name) || name is "." or ".." || name.IndexOfAny(['/', '\\', '\0']) >= 0)
            throw new ArgumentException("Ruta de archivo inválida.");
        return directory.TrimEnd('/') + "/" + name;
    }

    // These synchronous operations run on the transfer worker, never the UI thread.
    public static void Download(SftpClient client, string remote, string destination, bool overwrite,
        CancellationToken token, Action<long, long> progress)
    {
        var attributes = client.GetAttributes(remote);
        if (!attributes.IsRegularFile) throw new IOException("Solo se pueden descargar archivos regulares.");
        var temporary = Path.Combine(Path.GetDirectoryName(destination)!, ".aisys-" + Guid.NewGuid().ToString("N") + ".part");
        try
        {
            using (var output = new FileStream(temporary, FileMode.CreateNew, FileAccess.Write, FileShare.None))
            using (var input = client.OpenRead(remote))
            {
                Copy(input, output, attributes.Size, token, progress);
                output.Flush(true);
            }
            token.ThrowIfCancellationRequested();
            File.Move(temporary, destination, overwrite);
        }
        finally { if (File.Exists(temporary)) File.Delete(temporary); }
    }

    public static void Upload(SftpClient client, string source, string directory,
        CancellationToken token, Action<long, long> progress, bool overwrite = false)
    {
        var destination = Join(directory, Path.GetFileName(source));
        if (!overwrite && client.Exists(destination)) throw new IOException("Ya existe un archivo con ese nombre en el servidor. Esta versión no sobrescribe archivos remotos.");
        var temporary = Join(directory, ".aisys-" + Guid.NewGuid().ToString("N") + ".part");
        var created = false;
        try
        {
            using (var input = new FileStream(source, FileMode.Open, FileAccess.Read, FileShare.Read))
            using (var output = client.Open(temporary, FileMode.CreateNew, FileAccess.Write))
            {
                created = true;
                Copy(input, output, input.Length, token, progress);
                output.Flush();
            }
            token.ThrowIfCancellationRequested();
            string? previous = null;
            if (client.Exists(destination))
            {
                if (!overwrite) throw new IOException("El destino apareció durante la transferencia; no se reemplazó.");
                if (client.GetAttributes(destination).IsDirectory) throw new IOException("El destino es una carpeta del servidor: " + destination);
                // Explicit overwrite: set the original aside so a failed rename (not atomic) can restore it.
                previous = Join(directory, ".aisys-" + Guid.NewGuid().ToString("N") + ".bak");
                client.RenameFile(destination, previous);
            }
            try { client.RenameFile(temporary, destination); } // Standard SFTP rename, no POSIX overwrite extension.
            catch when (previous != null)
            {
                try { client.RenameFile(previous, destination); }
                catch { throw new IOException("No se pudo reemplazar el archivo remoto. El original se conserva en: " + previous); }
                throw;
            }
            created = false;
            if (previous != null)
                try { client.DeleteFile(previous); }
                catch { throw new IOException("El archivo se reemplazó, pero no se pudo retirar la copia anterior: " + previous); }
        }
        finally
        {
            if (created)
            {
                // If cleanup fails, explicitly report the retained .part path instead of claiming a clean cancellation.
                try { client.DeleteFile(temporary); }
                catch { throw new IOException("Transferencia incompleta. No se pudo retirar el temporal remoto: " + temporary); }
            }
        }
    }

    public static SftpConflictPolicy ParseConflictPolicy(string? value) => value switch
    {
        null or "" or "cancel" => SftpConflictPolicy.Cancel,
        "skip" => SftpConflictPolicy.Skip,
        "overwrite" => SftpConflictPolicy.Overwrite,
        _ => throw new ArgumentException("Política de conflictos inválida.")
    };

    private sealed record Item(string Source, string[] Segments, long Size);

    private static readonly Regex ReservedLocalName = new(@"^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$", RegexOptions.IgnoreCase);

    private static string LocalSegment(string name)
    {
        if (string.IsNullOrWhiteSpace(name) || name is "." or ".." || name.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0 ||
            name.EndsWith('.') || name.EndsWith(' ') || ReservedLocalName.IsMatch(name))
            throw new ArgumentException("Uno o más nombres no son válidos en el sistema de archivos local.");
        return name;
    }

    private static string RemoteDirectory(string directory, string[] segments)
    {
        var current = directory;
        foreach (var segment in segments.SkipLast(1)) current = Join(current, segment);
        return current;
    }

    private static void EnsureRemoteDirectory(SftpClient client, string directory, string[] segments)
    {
        var current = directory;
        foreach (var segment in segments.SkipLast(1))
        {
            current = Join(current, segment);
            if (client.Exists(current))
            {
                if (!client.GetAttributes(current).IsDirectory) throw new IOException("Existe un archivo con el nombre de una carpeta necesaria: " + current);
            }
            else client.CreateDirectory(current);
        }
    }

    // Local folders are expanded recursively; links/junctions are rejected so a transfer cannot leave the chosen tree.
    // shortcut: empty folders are not recreated on the server, add when requested.
    private static List<Item> ExpandLocal(IReadOnlyList<string> sources)
    {
        var items = new List<Item>();
        void Add(string path, string[] segments)
        {
            if (items.Count >= MaximumBatchFiles)
                throw new IOException($"La selección contiene más de {MaximumBatchFiles} archivos; no se inició ninguna transferencia.");
            items.Add(new Item(path, segments, new FileInfo(path).Length));
        }
        void Walk(string directory, string[] prefix)
        {
            foreach (var entry in new DirectoryInfo(directory).EnumerateFileSystemInfos().OrderBy(candidate => candidate.Name, StringComparer.Ordinal))
            {
                if (entry.Attributes.HasFlag(FileAttributes.ReparsePoint))
                    throw new IOException("La carpeta contiene enlaces simbólicos o uniones, que no se transfieren: " + entry.FullName);
                var segments = prefix.Append(entry.Name).ToArray();
                if (entry is DirectoryInfo child) Walk(child.FullName, segments); else Add(entry.FullName, segments);
            }
        }
        foreach (var source in sources)
        {
            var name = Path.GetFileName(source.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar));
            if (string.IsNullOrEmpty(name)) throw new ArgumentException("Ruta de archivo inválida.");
            if (Directory.Exists(source))
            {
                if (new DirectoryInfo(source).Attributes.HasFlag(FileAttributes.ReparsePoint))
                    throw new IOException("No se transfieren carpetas que sean enlaces simbólicos o uniones: " + source);
                Walk(source, [name]);
            }
            else if (File.Exists(source)) Add(source, [name]);
            else throw new FileNotFoundException("No se encontró el archivo o la carpeta seleccionada.", source);
        }
        return items;
    }

    // Returns the number of existing destinations skipped under SftpConflictPolicy.Skip.
    public static int UploadBatch(SftpClient client, IReadOnlyList<string> sources, string directory,
        CancellationToken token, Action<string, int, int, long, long> progress, SftpConflictPolicy policy = SftpConflictPolicy.Cancel)
    {
        if (sources.Count is < 1 or > MaximumBatchFiles) throw new ArgumentException($"Selecciona entre 1 y {MaximumBatchFiles} archivos.");
        var found = ExpandLocal(sources);
        if (found.Count == 0) throw new IOException("La selección no contiene archivos.");
        if (found.Select(file => string.Join("/", file.Segments)).Distinct(StringComparer.OrdinalIgnoreCase).Count() != found.Count)
            throw new IOException("El lote contiene nombres de archivo duplicados; no se inició ninguna transferencia.");
        var files = new List<Item>();
        var skipped = 0;
        foreach (var file in found)
        {
            var destination = Join(RemoteDirectory(directory, file.Segments), file.Segments[^1]);
            if (!client.Exists(destination)) { files.Add(file); continue; }
            if (policy == SftpConflictPolicy.Cancel)
                throw new IOException("Uno o más archivos ya existen en el servidor. No se inició ninguna transferencia ni se reemplazaron archivos.");
            if (client.GetAttributes(destination).IsDirectory) throw new IOException("El destino es una carpeta del servidor: " + destination);
            if (policy == SftpConflictPolicy.Skip) skipped++; else files.Add(file);
        }
        var total = files.Sum(file => file.Size);
        long completedBytes = 0;
        for (var index = 0; index < files.Count; index++)
        {
            token.ThrowIfCancellationRequested();
            var file = files[index];
            var label = string.Join("/", file.Segments);
            progress(label, index, files.Count, completedBytes, total);
            EnsureRemoteDirectory(client, directory, file.Segments);
            Upload(client, file.Source, RemoteDirectory(directory, file.Segments), token,
                (bytes, _) => progress(label, index, files.Count, completedBytes + bytes, total), policy == SftpConflictPolicy.Overwrite);
            completedBytes += file.Size;
            progress(label, index + 1, files.Count, completedBytes, total);
        }
        return skipped;
    }

    private static string LocalDestination(string directory, string[] segments)
    {
        var root = Path.GetFullPath(directory).TrimEnd(Path.DirectorySeparatorChar);
        var full = Path.GetFullPath(Path.Combine(new[] { root }.Concat(segments).ToArray()));
        if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("La ruta local queda fuera de la carpeta elegida.");
        return full;
    }

    private static void EnsureLocalDirectory(string directory, string[] segments)
    {
        var current = Path.GetFullPath(directory);
        foreach (var segment in segments.SkipLast(1))
        {
            current = Path.Combine(current, segment);
            var info = new DirectoryInfo(current);
            if (info.Exists)
            {
                if (info.Attributes.HasFlag(FileAttributes.ReparsePoint)) throw new IOException("Una carpeta local de destino es un enlace o unión: " + current);
            }
            else if (File.Exists(current)) throw new IOException("Existe un archivo local con el nombre de una carpeta necesaria: " + current);
            else Directory.CreateDirectory(current);
        }
    }

    // Returns the number of existing local files skipped under SftpConflictPolicy.Skip.
    public static int DownloadBatch(SftpClient client, IReadOnlyList<(string RemotePath, string LocalName)> files, string directory,
        CancellationToken token, Action<string, int, int, long, long> progress, SftpConflictPolicy policy = SftpConflictPolicy.Cancel)
    {
        if (files.Count is < 1 or > MaximumBatchFiles) throw new ArgumentException($"Selecciona entre 1 y {MaximumBatchFiles} archivos.");
        if (!Directory.Exists(directory)) throw new DirectoryNotFoundException("La carpeta local de descarga no existe.");
        var names = files.Select(file => LocalSegment(file.LocalName)).ToArray();
        if (names.Distinct(StringComparer.OrdinalIgnoreCase).Count() != names.Length)
            throw new IOException("Los nombres remotos no son únicos después de adaptarlos al sistema de archivos local.");
        var found = new List<(string Remote, string[] Segments, long Size)>();
        void Add(string remote, string[] segments, long size)
        {
            if (found.Count >= MaximumBatchFiles)
                throw new IOException($"La selección contiene más de {MaximumBatchFiles} archivos; no se inició ninguna descarga.");
            found.Add((remote, segments, size));
        }
        // shortcut: empty remote folders are not recreated locally, add when requested.
        void Walk(string remote, string[] prefix)
        {
            foreach (var entry in client.ListDirectory(remote).ToArray())
            {
                if (entry.Name is "." or "..") continue;
                if (entry.Attributes.IsSymbolicLink)
                    throw new IOException("La carpeta remota contiene enlaces simbólicos, que no se descargan: " + entry.FullName);
                var segments = prefix.Append(LocalSegment(entry.Name)).ToArray();
                if (entry.Attributes.IsDirectory) Walk(entry.FullName, segments);
                else if (entry.Attributes.IsRegularFile) Add(entry.FullName, segments, entry.Attributes.Size);
                else throw new IOException("Solo se pueden descargar archivos regulares: " + entry.FullName);
            }
        }
        for (var index = 0; index < files.Count; index++)
        {
            var attribute = client.GetAttributes(files[index].RemotePath);
            if (attribute.IsDirectory) Walk(files[index].RemotePath, [names[index]]);
            else if (attribute.IsRegularFile) Add(files[index].RemotePath, [names[index]], attribute.Size);
            else throw new IOException("Solo se pueden descargar archivos regulares.");
        }
        if (found.Select(file => string.Join("/", file.Segments)).Distinct(StringComparer.OrdinalIgnoreCase).Count() != found.Count)
            throw new IOException("Los nombres remotos no son únicos después de adaptarlos al sistema de archivos local.");
        var kept = new List<(string Remote, string[] Segments, string Destination, long Size)>();
        var skipped = 0;
        foreach (var file in found)
        {
            var destination = LocalDestination(directory, file.Segments);
            if (Directory.Exists(destination)) throw new IOException("El destino local es una carpeta: " + destination);
            if (!File.Exists(destination)) { kept.Add((file.Remote, file.Segments, destination, file.Size)); continue; }
            if (policy == SftpConflictPolicy.Cancel)
                throw new IOException("Ya existe uno o más archivos seleccionados en la carpeta local. No se inició ninguna descarga.");
            if (policy == SftpConflictPolicy.Skip) skipped++; else kept.Add((file.Remote, file.Segments, destination, file.Size));
        }
        var total = kept.Sum(file => file.Size);
        long completedBytes = 0;
        for (var index = 0; index < kept.Count; index++)
        {
            token.ThrowIfCancellationRequested();
            var file = kept[index];
            var label = string.Join("/", file.Segments);
            progress(label, index, kept.Count, completedBytes, total);
            EnsureLocalDirectory(directory, file.Segments);
            Download(client, file.Remote, file.Destination, policy == SftpConflictPolicy.Overwrite, token,
                (bytes, _) => progress(label, index, kept.Count, completedBytes + bytes, total));
            completedBytes += file.Size;
            progress(label, index + 1, kept.Count, completedBytes, total);
        }
        return skipped;
    }

    private static void Copy(Stream input, Stream output, long expected, CancellationToken token, Action<long, long> progress)
    {
        var buffer = new byte[65536];
        long copied = 0;
        progress(0, expected);
        while (true)
        {
            token.ThrowIfCancellationRequested();
            var count = input.Read(buffer, 0, buffer.Length);
            if (count == 0) break;
            token.ThrowIfCancellationRequested();
            copied = checked(copied + count);
            if (copied > expected) throw new IOException("El archivo cambió de tamaño durante la transferencia.");
            output.Write(buffer, 0, count);
            progress(copied, expected);
        }
        if (copied != expected) throw new IOException("La transferencia quedó incompleta o el archivo cambió de tamaño.");
    }
}
