using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using Renci.SshNet;
using Renci.SshNet.Common;

namespace AiSysadminDesktop;

/// <summary>Autenticación SSH: clave (con frase si hace falta), contraseña y preguntas del servidor (MFA).</summary>
public static class SshLogin
{
    /// <summary>Pide un dato al usuario; null cancela la conexión.</summary>
    public delegate string? Ask(string question, bool echo);

    private static readonly TimeSpan NetworkTimeout = TimeSpan.FromSeconds(20);
    // Igual al LoginGraceTime predeterminado de OpenSSH: da tiempo a verificar la huella o escribir un código.
    private static readonly TimeSpan PersonTimeout = TimeSpan.FromMinutes(2);

    public static ConnectionInfo Create(string host, int port, string user, string? password, string? privateKey, Ask ask)
    {
        var methods = new List<AuthenticationMethod>();
        if (!string.IsNullOrEmpty(privateKey)) methods.Add(new PrivateKeyAuthenticationMethod(user, LoadKey(privateKey, ask)));
        var saved = new SavedPassword(user, password ?? "");
        if (methods.Count == 0 || !string.IsNullOrEmpty(password)) methods.Add(saved);
        methods.Add(new ServerQuestions(user, () => saved.Rejected || string.IsNullOrEmpty(password) ? null : password, ask));
        return new ConnectionInfo(host, port, user, methods.ToArray()) { Timeout = NetworkTimeout };
    }

    public static void Connect(BaseClient client)
    {
        client.KeepAliveInterval = TimeSpan.FromSeconds(30);
        // SSH.NET cuenta también el tiempo de los diálogos: se amplía cuando el servidor ya respondió.
        client.ServerIdentificationReceived += (_, _) => client.ConnectionInfo.Timeout = PersonTimeout;
        var rejected = false;
        client.HostKeyReceived += (_, e) => rejected = !e.CanTrust; // Se ejecuta después de SshHostTrust.
        try { client.Connect(); }
        catch (SshConnectionException error) when (rejected)
        { throw new InvalidOperationException(UserLanguage.Text("No se confirmó la identidad del servidor."), error); }
        finally { client.ConnectionInfo.Timeout = NetworkTimeout; }
    }

    public static ShellStream OpenShell(SshClient client, uint columns, uint rows)
    {
        var stream = client.CreateShellStream("xterm-256color", columns, rows, columns, rows, 1024);
        // Tras un corte de red, SSH.NET deja Read bloqueado: cerrar la terminal lo libera.
        stream.ErrorOccurred += (_, _) => stream.Dispose();
        return stream;
    }

    /// <summary>Solo los fallos de red justifican reintentar sin intervención del usuario.</summary>
    public static bool IsNetworkFailure(Exception error) => error is System.Net.Sockets.SocketException or SshOperationTimeoutException;

    /// <summary>Reconoce la pregunta por la contraseña de la cuenta, no por códigos de un solo uso.</summary>
    public static bool AsksForAccountPassword(string question) => Regex.IsMatch(question.Trim(),
        @"^(\([^)]*\)\s*)?(\S+'s\s+)?(password|contraseña)(\s+(for|para)\s+\S+)?\s*:?$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);

    private static PrivateKeyFile LoadKey(string key, Ask ask)
    {
        var content = key.Trim().StartsWith("-----BEGIN", StringComparison.Ordinal) ? Encoding.UTF8.GetBytes(key) : File.ReadAllBytes(key);
        string? phrase = null;
        for (var attempt = 0; ; attempt++)
        {
            try { return new PrivateKeyFile(new MemoryStream(content), phrase); }
            catch (SshPassPhraseNullOrEmptyException) when (attempt < 3) { }
            // Una frase incorrecta produce errores distintos según el formato de la clave.
            catch (Exception) when (phrase != null && attempt < 3) { }
            catch (Exception) when (phrase != null) { throw new InvalidOperationException(UserLanguage.Text("La frase de contraseña de la clave no es correcta.")); }
            phrase = ask(UserLanguage.Text(phrase == null ? "Escribe la frase de contraseña de la clave privada." : "La frase no es correcta. Vuelve a escribirla."), false)
                ?? throw Cancelled();
        }
    }

    private static OperationCanceledException Cancelled() => new(UserLanguage.Text("Conexión cancelada."));

    private sealed class SavedPassword(string user, string password) : PasswordAuthenticationMethod(user, password)
    {
        public bool Rejected { get; private set; }
        public override AuthenticationResult Authenticate(Session session)
        {
            Rejected = false;
            var result = base.Authenticate(session);
            Rejected = result == AuthenticationResult.Failure;
            return result;
        }
    }

    private sealed class ServerQuestions : KeyboardInteractiveAuthenticationMethod
    {
        private bool _passwordSent;
        public ServerQuestions(string user, Func<string?> savedPassword, Ask ask) : base(user) => AuthenticationPrompt += (_, e) =>
        {
            foreach (var prompt in e.Prompts)
            {
                if (!_passwordSent && !prompt.IsEchoed && savedPassword() is { } saved && AsksForAccountPassword(prompt.Request))
                {
                    _passwordSent = true;
                    prompt.Response = saved;
                }
                else prompt.Response = ask(string.Join("\n", new[] { e.Instruction, prompt.Request }.Where(text => !string.IsNullOrWhiteSpace(text))), prompt.IsEchoed) ?? throw Cancelled();
            }
        };
        public override AuthenticationResult Authenticate(Session session)
        {
            _passwordSent = false;
            return base.Authenticate(session);
        }
    }
}
