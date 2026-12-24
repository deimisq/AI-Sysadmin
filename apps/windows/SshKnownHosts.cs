using System.IO;
using System.Security.Cryptography;
using System.Text.Json;

namespace AiSysadminDesktop;

/// <summary>Huellas SSH aceptadas por el usuario, por destino «host:puerto».</summary>
public sealed class SshKnownHosts(string path)
{
    public sealed record Entry(string host, string fingerprint);
    private readonly object _gate = new();

    public static string Fingerprint(byte[] hostKey) => "SHA256:" + Convert.ToBase64String(SHA256.HashData(hostKey)).TrimEnd('=');

    public string? Find(string host)
    {
        lock (_gate) return Read().GetValueOrDefault(host);
    }

    public Entry[] List()
    {
        lock (_gate) return Read().OrderBy(item => item.Key, StringComparer.OrdinalIgnoreCase).Select(item => new Entry(item.Key, item.Value)).ToArray();
    }

    public void Save(string host, string fingerprint)
    {
        lock (_gate) { var hosts = Read(); hosts[host] = fingerprint; Write(hosts); }
    }

    public void Remove(string host)
    {
        lock (_gate) { var hosts = Read(); if (hosts.Remove(host)) Write(hosts); }
    }

    private Dictionary<string, string> Read() => File.Exists(path)
        ? JsonSerializer.Deserialize<Dictionary<string, string>>(File.ReadAllText(path)) ?? new()
        : new();

    private void Write(Dictionary<string, string> hosts)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var pending = path + ".tmp";
        File.WriteAllText(pending, JsonSerializer.Serialize(hosts));
        File.Move(pending, path, true);
    }
}
