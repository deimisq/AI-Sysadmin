using System.Text.Json;
using System.Windows;
using MessageBox = System.Windows.MessageBox;

namespace AiSysadminDesktop;

public partial class MainWindow
{
    private readonly AppUpdates _updates = new();
    private volatile bool _sessionEnding;
    private bool _updateResultChecked;
    protected override void OnClosing(System.ComponentModel.CancelEventArgs e)
    {
        base.OnClosing(e);
        if (!e.Cancel) {
            // A pending verified update is applied after a normal close, never while Windows is ending the session.
            if (!_sessionEnding) _updates.TryApplyOnExit();
            SaveWindowPresentation();
        }
    }
    private async Task<object> HandleUpdateAsync(string type,JsonElement payload)
    {
        if(!_updateResultChecked) {
            _updateResultChecked=true;
            if(_updates.TakeResult() is { } result) {
                var message=string.Format(result.Status=="success" ? UserLanguage.Text("Se instaló la versión {0}.") : result.Status=="rolled_back" ? UserLanguage.Text("La actualización a la versión {0} falló. Se restauró la versión anterior.") : UserLanguage.Text("La actualización a la versión {0} falló. Revisa el registro de instalación en la carpeta de datos."),result.Version);
                _ = Dispatcher.BeginInvoke(new Action(() => { MessageBox.Show(this,message,UserLanguage.Text("Actualización"),MessageBoxButton.OK,result.Status=="success" ? MessageBoxImage.Information : MessageBoxImage.Warning); }));
            }
        }
        if(type is "OPEN_SENTRAIT" or "OPEN_SPONSORS") {
            var destination = type == "OPEN_SPONSORS" ? DesktopShellPolicy.SponsorsWebsite : DesktopShellPolicy.OfficialWebsite;
            System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(destination) { UseShellExecute=true });
            return true;
        }
        if(type=="APP_INFO") return new {
            version=AppUpdates.CurrentVersion, product="AI Sysadmin Agent", repository=AppUpdates.Repository,
            runtime=System.Runtime.InteropServices.RuntimeInformation.FrameworkDescription,
            architecture=System.Runtime.InteropServices.RuntimeInformation.ProcessArchitecture.ToString(),
            os=System.Runtime.InteropServices.RuntimeInformation.OSDescription,
            commit=typeof(AppUpdates).Assembly.GetCustomAttributes(typeof(System.Reflection.AssemblyInformationalVersionAttribute),false)
                .Cast<System.Reflection.AssemblyInformationalVersionAttribute>().First().InformationalVersion.Split('+').ElementAtOrDefault(1) ?? "",
            data_directory=System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"AiSysadmin"),
            installed=AppUpdates.InstallRoot()!=null
        };
        if(type=="UPDATE_TOKEN") { _updates.SaveToken(payload.GetProperty("token").GetString() ?? ""); return _updates.Status(); }
        if(type=="UPDATE_CHECK") await _updates.CheckAsync();
        if(type=="UPDATE_DOWNLOAD") {
            if(MessageBox.Show(this,UserLanguage.Text("¿Descargar la actualización desde los releases de deimisq/AI-Sysadmin? No se instalará hasta que lo apruebes."),UserLanguage.Text("Descargar actualización"),MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes) return _updates.Status();
            await _updates.DownloadAsync();
        }
        if(type=="UPDATE_AUTO") _updates.SetAutoDownload(payload.GetProperty("enabled").GetBoolean());
        if(type=="UPDATE_INSTALL") {
            if(MessageBox.Show(this,string.Format(UserLanguage.Text("Se instalará la versión {0}. La aplicación se reiniciará para aplicar los cambios."),_updates.Version),UserLanguage.Text("Instalar actualización"),MessageBoxButton.YesNo,MessageBoxImage.Question)!=MessageBoxResult.Yes) return _updates.Status();
            _updates.Apply(true); Close();
        }
        return _updates.Status();
    }
}
