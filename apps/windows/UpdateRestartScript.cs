using System.Text;
using System.Text.Json;

namespace AiSysadminDesktop;

public static class UpdateRestartScript
{
    public static string Create(int processId, string installer, string root, string digest, long size, string log, string backup, string errorMessage, string? result = null, string version = "", bool relaunch = true)
    {
        var encoded = Convert.ToBase64String(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new { processId, installer, root, digest, size, log, backup, errorMessage, result, version, relaunch })));
        return $$"""
            $ErrorActionPreference='Stop'
            $plan=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('{{encoded}}')) | ConvertFrom-Json
            Wait-Process -Id $plan.processId -ErrorAction SilentlyContinue
            function Write-Result($status) { if ($plan.result) { try { [IO.File]::WriteAllText($plan.result, (@{version=$plan.version;status=$status} | ConvertTo-Json -Compress)) } catch { } } }
            $backupReady=$false
            $status='failed'
            $newApp=$null
            try {
                if ((Get-Item -LiteralPath $plan.installer).Length -ne $plan.size -or (Get-FileHash -LiteralPath $plan.installer -Algorithm SHA256).Hash -ne $plan.digest) { throw 'SHA256/size mismatch' }
                New-Item -ItemType Directory -Path $plan.backup -ErrorAction Stop | Out-Null
                $snapshot=Join-Path $plan.backup 'installation'
                & "$env:SystemRoot\System32\robocopy.exe" $plan.root $snapshot '/E' '/COPY:DAT' '/DCOPY:DAT' '/R:1' '/W:1' '/XJ' '/SL' | Out-Null
                if ($LASTEXITCODE -ge 8 -or -not(Test-Path -LiteralPath (Join-Path $snapshot 'AiSysadmin.exe'))) { throw 'Could not create a complete installation backup' }
                $backupReady=$true
                $arguments=@('/SP-','/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/NORESTARTAPPLICATIONS',('/DIR="'+$plan.root+'"'),('/LOG="'+$plan.log+'"'))
                $setup=Start-Process -FilePath $plan.installer -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
                if ($setup.ExitCode -ne 0) { throw ('Installer exit: '+$setup.ExitCode) }
                $executable=Join-Path $plan.root 'AiSysadmin.exe'
                if (-not(Test-Path -LiteralPath $executable)) { throw 'Missing installed executable' }
                Write-Result 'success'
                if ($plan.relaunch) {
                    $newApp=Start-Process -FilePath $executable -WorkingDirectory $plan.root -PassThru
                    if (-not $newApp.WaitForInputIdle(15000)) { throw 'The updated application did not become ready' }
                }
                $cleanupWarning=''
                try { Remove-Item -LiteralPath $plan.backup -Recurse -Force -ErrorAction Stop }
                catch { $cleanupWarning='The update succeeded, but the rollback backup was retained at '+$plan.backup }
                Remove-Item -LiteralPath $plan.installer -ErrorAction SilentlyContinue
                if ($cleanupWarning) {
                    [IO.File]::WriteAllText($plan.log+'.rollback-retained.txt',$cleanupWarning)
                    if ($plan.relaunch) {
                        Add-Type -AssemblyName System.Windows.Forms
                        [System.Windows.Forms.MessageBox]::Show($cleanupWarning,'AI Sysadmin Agent') | Out-Null
                    }
                }
            } catch {
                $failure=$_.Exception.Message
                $recovery=''
                if ($newApp -and -not $newApp.HasExited) {
                    $null=$newApp.CloseMainWindow()
                    if (-not $newApp.WaitForExit(5000)) { $recovery='No fue posible cerrar normalmente la versión nueva. La copia de recuperación queda en '+$plan.backup }
                }
                if ($backupReady -and (-not $newApp -or $newApp.HasExited)) {
                    try {
                        $snapshot=Join-Path $plan.backup 'installation'
                        & "$env:SystemRoot\System32\robocopy.exe" $snapshot $plan.root '/MIR' '/COPY:DAT' '/DCOPY:DAT' '/R:1' '/W:1' '/XJ' '/SL' | Out-Null
                        if ($LASTEXITCODE -ge 8 -or -not(Test-Path -LiteralPath (Join-Path $plan.root 'AiSysadmin.exe'))) { throw 'Robocopy restore failed' }
                        $status='rolled_back'
                        if ($plan.relaunch) {
                            Start-Process -FilePath (Join-Path $plan.root 'AiSysadmin.exe') -WorkingDirectory $plan.root
                            $recovery='Se restauró y abrió la versión anterior.'
                        } else { $recovery='Se restauró la versión anterior.' }
                    } catch { $recovery='La restauración automática no se pudo completar. La copia de recuperación queda en '+$plan.backup }
                }
                if (-not $backupReady -and (Test-Path -LiteralPath $plan.backup)) {
                    try { Remove-Item -LiteralPath $plan.backup -Recurse -Force -ErrorAction Stop }
                    catch { $recovery='No se pudo retirar la copia incompleta: '+$plan.backup }
                }
                [IO.File]::WriteAllText($plan.log+'.error.txt', ($failure+' '+$recovery).Trim())
                Write-Result $status
                if ($plan.relaunch) {
                    Add-Type -AssemblyName System.Windows.Forms
                    [System.Windows.Forms.MessageBox]::Show(($plan.errorMessage+' '+$recovery).Trim(),'AI Sysadmin Agent') | Out-Null
                }
            }
            """;
    }
}
