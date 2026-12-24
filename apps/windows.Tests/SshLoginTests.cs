using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Text.Json;
using AiSysadminDesktop;
using Renci.SshNet;
using Renci.SshNet.Common;
using Xunit;

public sealed class SshLoginTests : IDisposable
{
    private readonly string _folder = Directory.CreateTempSubdirectory("aisys-ssh-login-").FullName;
    public void Dispose() => Directory.Delete(_folder, true);

    [Fact]
    public void KnownHostsKeepReplaceAndRemoveFingerprintsPerDestination()
    {
        var path = Path.Combine(_folder, "nested", "known-hosts.json");
        var hosts = new SshKnownHosts(path);
        Assert.Null(hosts.Find("b.example:22"));
        Assert.Empty(hosts.List());
        hosts.Save("b.example:22", "SHA256:old"); hosts.Save("a.example:2222", "SHA256:other"); hosts.Save("b.example:22", "SHA256:new");
        hosts = new SshKnownHosts(path);
        Assert.Equal([new("a.example:2222", "SHA256:other"), new("b.example:22", "SHA256:new")], hosts.List());
        hosts.Remove("b.example:22"); hosts.Remove("missing:22");
        Assert.Null(hosts.Find("b.example:22"));
        Assert.Equal("SHA256:other", hosts.Find("a.example:2222"));
        // A damaged file must not turn known servers into new ones.
        File.WriteAllText(path, "{");
        Assert.Throws<JsonException>(() => hosts.Find("a.example:2222"));
    }

    [Theory]
    [InlineData("Password: ", true)]
    [InlineData("(user@server) Password: ", true)]
    [InlineData("user@server's password: ", true)]
    [InlineData("Password for user@server:", true)]
    [InlineData("Contraseña:", true)]
    [InlineData("One-time password (OATH) for `user': ", false)]
    [InlineData("One-time password: ", false)]
    [InlineData("New password: ", false)]
    [InlineData("Verification code: ", false)]
    public void OnlyTheAccountPasswordQuestionMayUseTheSavedPassword(string question, bool expected) =>
        Assert.Equal(expected, SshLogin.AsksForAccountPassword(question));

    [SshLabFact]
    public async Task MfaPassphraseSlowAnswersAndClosedShellsWorkAgainstTheLoopbackServer()
    {
        var password = Guid.NewGuid().ToString("N");
        var phrase = Guid.NewGuid().ToString("N");
        var keyPath = Path.Combine(_folder, "id_test");
        using (var keygen = Process.Start(new ProcessStartInfo("ssh-keygen", ["-q", "-t", "ed25519", "-N", phrase, "-f", keyPath]) { UseShellExecute = false, CreateNoWindow = true })!)
        {
            await keygen.WaitForExitAsync(); Assert.Equal(0, keygen.ExitCode);
        }
        var start = new ProcessStartInfo(Environment.GetEnvironmentVariable("AI_AGENT_SSH_LAB_PYTHON")!) { RedirectStandardOutput = true, UseShellExecute = false, CreateNoWindow = true };
        foreach (var argument in new[] { Path.Combine(AppContext.BaseDirectory, "fixtures", "ssh_lab.py"), password, (await File.ReadAllTextAsync(keyPath + ".pub")).Trim() }) start.ArgumentList.Add(argument);
        using var process = Process.Start(start)!;
        try
        {
            using var deadline = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            using var ready = JsonDocument.Parse((await process.StandardOutput.ReadLineAsync(deadline.Token))!);
            var port = ready.RootElement.GetProperty("port").GetInt32();
            var hostKey = Convert.FromBase64String(ready.RootElement.GetProperty("host_key").GetString()!);
            var asked = new List<string>();
            T Open<T>(ConnectionInfo info, Func<ConnectionInfo, T> create, int hostDelay = 0) where T : BaseClient
            {
                var client = create(info);
                client.HostKeyReceived += (_, e) => { Thread.Sleep(hostDelay); e.CanTrust = CryptographicOperations.FixedTimeEquals(hostKey, e.HostKey); };
                try { SshLogin.Connect(client); return client; } catch { client.Dispose(); throw; }
            }
            ConnectionInfo Mfa(string? saved, Func<string, string?> answer) => SshLogin.Create("127.0.0.1", port, "mfa", saved, null, (question, _) => { asked.Add(question); return answer(question); });

            // The saved password answers its own question; only the code is requested, and a person may be slower than the network limit.
            var mfa = Mfa(password, _ => { Thread.Sleep(1500); return "123456"; });
            mfa.Timeout = TimeSpan.FromSeconds(1);
            using (var client = Open(mfa, info => new SshClient(info), hostDelay: 1500))
            {
                Assert.True(client.IsConnected);
                Assert.Equal("Verification code: ", Assert.Single(asked));
                Assert.Equal(TimeSpan.FromSeconds(30), client.KeepAliveInterval);
                Assert.Equal(TimeSpan.FromSeconds(20), client.ConnectionInfo.Timeout);
                using var sftp = Open(client.ConnectionInfo, info => new SftpClient(info));
                Assert.Equal("/", LocalSftpBrowser.List(sftp, ".").path);
                Assert.Equal(2, asked.Count);

                // An idle shell blocks in Read; once the remote shell exits, Read returns 0 while the connection stays open.
                using var shell = SshLogin.OpenShell(client, 80, 24);
                var read = Task.Run(() => { var buffer = new byte[64]; while (shell.Read(buffer, 0, buffer.Length) > 0) { } });
                Assert.NotSame(read, await Task.WhenAny(read, Task.Delay(500)));
                shell.Write("exit\n"); shell.Flush();
                await read.WaitAsync(TimeSpan.FromSeconds(5));
                Assert.True(client.IsConnected);
            }

            asked.Clear();
            Open(Mfa(null, question => question.Contains("code") ? "123456" : password), info => new SshClient(info)).Dispose();
            Assert.Equal(2, asked.Count);
            asked.Clear();
            Assert.ThrowsAny<Exception>(() => Open(Mfa(password, _ => null), info => new SshClient(info)));
            Assert.Single(asked);
            Assert.Throws<SshAuthenticationException>(() => Open(Mfa(password, _ => "000000"), info => new SshClient(info)));

            using (var untrusted = new SshClient(Mfa(password, _ => null)))
            {
                untrusted.HostKeyReceived += (_, e) => e.CanTrust = false;
                Assert.Contains("identidad", Assert.Throws<InvalidOperationException>(() => SshLogin.Connect(untrusted)).Message);
            }

            // Both a path and pasted content ask for the phrase, and a mistake can be corrected.
            foreach (var key in new[] { keyPath, await File.ReadAllTextAsync(keyPath) })
            {
                var answers = new Queue<string>(["wrong", phrase]);
                Open(SshLogin.Create("127.0.0.1", port, "key", null, key, (_, echo) => { Assert.False(echo); return answers.Dequeue(); }), info => new SshClient(info)).Dispose();
                Assert.Empty(answers);
            }
            var attempts = 0;
            Assert.Throws<InvalidOperationException>(() => SshLogin.Create("127.0.0.1", port, "key", null, keyPath, (_, _) => { attempts++; return "wrong"; }));
            Assert.Equal(3, attempts);
            Assert.Throws<OperationCanceledException>(() => SshLogin.Create("127.0.0.1", port, "key", null, keyPath, (_, _) => null));

            // Losing the server ends the read and is distinguishable from a normal exit.
            using var dropped = Open(Mfa(password, _ => "123456"), info => new SshClient(info));
            using var lostShell = SshLogin.OpenShell(dropped, 80, 24);
            var lost = Task.Run(() => { var buffer = new byte[64]; try { while (lostShell.Read(buffer, 0, buffer.Length) > 0) { } } catch (Exception) { } return dropped.IsConnected; });
            process.Kill(true);
            Assert.False(await lost.WaitAsync(TimeSpan.FromSeconds(10)));
        }
        finally { if (!process.HasExited) process.Kill(true); await process.WaitForExitAsync(); }

        // Nothing listens any more: a retryable network failure, unlike a rejected login.
        using var refused = new SshClient(SshLogin.Create("127.0.0.1", 1, "lab", password, null, (_, _) => null));
        Assert.True(SshLogin.IsNetworkFailure(Assert.ThrowsAny<Exception>(() => SshLogin.Connect(refused))));
        Assert.False(SshLogin.IsNetworkFailure(new SshAuthenticationException("rejected")));
    }
}
