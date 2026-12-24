using System.IO;
using System.Windows;
using Renci.SshNet;

namespace AiSysadminDesktop;

internal static class SshHostTrust
{
    private static readonly object PromptGate = new();
    internal static readonly SshKnownHosts Known = new(Path.Combine(
        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AiSysadmin", "known-hosts.json"));

    /// <param name="interactive">Con false, un servidor nuevo o cambiado se rechaza sin preguntar.</param>
    internal static void Configure(BaseClient client, string host, int port, Window owner, bool interactive = true)
    {
        client.HostKeyReceived += (_, e) =>
        {
            e.CanTrust = false;
            var key = $"{host}:{port}";
            var fingerprint = SshKnownHosts.Fingerprint(e.HostKey);
            lock (PromptGate)
            {
                var known = Known.Find(key);
                if (known == fingerprint) { e.CanTrust = true; return; }
                if (!interactive || !owner.Dispatcher.Invoke(() => SshDialog.ConfirmHost(owner, key, fingerprint, known))) return;
                Known.Save(key, fingerprint);
                e.CanTrust = true;
            }
        };
    }
}
