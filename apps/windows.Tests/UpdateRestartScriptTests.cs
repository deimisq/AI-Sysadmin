using System.Diagnostics;
using System.Text;
using System.Text.Json;
using AiSysadminDesktop;
using Xunit;

public sealed class UpdateRestartScriptTests
{
    [Fact] public async Task PathsAreDataAndGeneratedPowerShellParsesWithoutExecutingIt()
    {
        var root=@"C:\synthetic folder\O'Brien & data";
        var backup=@"C:\synthetic updates\rollback";
        var script=UpdateRestartScript.Create(123,root+@"\setup.exe",root,new string('a',64),7,root+@"\install.log",backup,"Error sintético");
        var start=script.IndexOf("FromBase64String('",StringComparison.Ordinal)+"FromBase64String('".Length;
        var end=script.IndexOf("')",start,StringComparison.Ordinal);
        using var plan=JsonDocument.Parse(Convert.FromBase64String(script[start..end]));
        Assert.Equal(root,plan.RootElement.GetProperty("root").GetString());
        Assert.Equal(backup,plan.RootElement.GetProperty("backup").GetString());
        Assert.DoesNotContain(root,script);
        Assert.Contains("robocopy.exe",script);
        Assert.Contains("'/MIR'",script);
        var encoded=Convert.ToBase64String(Encoding.UTF8.GetBytes(script));
        var parser=$"$tokens=$null;$errors=$null;[System.Management.Automation.Language.Parser]::ParseInput([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{encoded}')),[ref]$tokens,[ref]$errors)|Out-Null;if($errors.Count){{exit 1}}";
        var info=new ProcessStartInfo("powershell.exe"){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden};
        foreach(var argument in new[]{"-NoProfile","-NonInteractive","-EncodedCommand",Convert.ToBase64String(Encoding.Unicode.GetBytes(parser))})info.ArgumentList.Add(argument);
        using var process=Process.Start(info)!;
        await process.WaitForExitAsync().WaitAsync(TimeSpan.FromSeconds(20));
        Assert.Equal(0,process.ExitCode);
    }
    [Fact] public void ApplyOnExitModeDoesNotRelaunchAndWritesResultMarker()
    {
        var root=@"C:\synthetic folder\app";
        var script=UpdateRestartScript.Create(123,root+@"\setup.exe",root,new string('a',64),7,root+@"\install.log",@"C:\synthetic updates\rollback","Error sintético",@"C:\synthetic updates\update-result.json","0.11.9",false);
        var start=script.IndexOf("FromBase64String('",StringComparison.Ordinal)+"FromBase64String('".Length;
        var end=script.IndexOf("')",start,StringComparison.Ordinal);
        using var plan=JsonDocument.Parse(Convert.FromBase64String(script[start..end]));
        Assert.False(plan.RootElement.GetProperty("relaunch").GetBoolean());
        Assert.Equal("0.11.9",plan.RootElement.GetProperty("version").GetString());
        // Every Start-Process of the app is guarded by the relaunch flag in the plan.
        Assert.Contains("if ($plan.relaunch) {",script);
        Assert.Contains("Write-Result 'success'",script);
        Assert.Contains("'rolled_back'",script);
    }
}
