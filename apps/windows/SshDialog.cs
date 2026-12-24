using System.Runtime.InteropServices;
using System.Windows;
using Cursors = System.Windows.Input.Cursors;
using System.Windows.Interop;
using Controls = System.Windows.Controls;
using Media = System.Windows.Media;

namespace AiSysadminDesktop;

internal sealed class SshDialog : Window
{
    private const int WmSetCursor = 0x0020;
    [DllImport("user32.dll", EntryPoint = "LoadCursorW")]
    private static extern IntPtr LoadCursor(IntPtr instance, IntPtr name);
    [DllImport("user32.dll")]
    private static extern IntPtr SetCursor(IntPtr cursor);
    [DllImport("user32.dll")]
    private static extern int ShowCursor(bool show);
    [DllImport("user32.dll")]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool GetCursorInfo(ref CursorInfo info);
    [StructLayout(LayoutKind.Sequential)]
    private struct CursorInfo
    {
        public int Size;
        public int Flags;
        public IntPtr Handle;
        public int X;
        public int Y;
    }

    private static void EnsureVisibleCursor()
    {
        SetCursor(LoadCursor(IntPtr.Zero, new IntPtr(32512)));
        var info = new CursorInfo { Size = Marshal.SizeOf<CursorInfo>() };
        // SetCursor alone cannot make a cursor visible when its display count is negative.
        // Only repair a hidden state, so pointer movement cannot keep increasing the count.
        if (GetCursorInfo(ref info) && info.Flags == 0)
            for (var attempt = 0; attempt < 32; attempt++)
                if (ShowCursor(true) >= 0) break;
    }

    private SshDialog(Window owner, string title, string heading, string accept, params UIElement[] body)
    {
        Owner = owner;
        Title = title;
        Width = 520;
        SizeToContent = SizeToContent.Height;
        ResizeMode = ResizeMode.NoResize;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;
        ShowInTaskbar = false;
        Cursor = Cursors.Arrow;
        ForceCursor = true;
        Background = Brush(32);
        Foreground = Media.Brushes.WhiteSmoke;
        FontFamily = new Media.FontFamily("Segoe UI");
        FontSize = 13;

        var content = new Controls.StackPanel { Margin = new Thickness(22) };
        content.Children.Add(new Controls.TextBlock {
            Text = heading, FontSize = 16, FontWeight = FontWeights.SemiBold, TextWrapping = TextWrapping.Wrap
        });
        foreach (var element in body) content.Children.Add(element);
        var buttons = new Controls.StackPanel {
            Orientation = Controls.Orientation.Horizontal,
            HorizontalAlignment = System.Windows.HorizontalAlignment.Right,
            Margin = new Thickness(0, 20, 0, 0)
        };
        // Con un campo para escribir, Intro acepta; al confirmar una identidad, la opción segura es cancelar.
        var field = body.FirstOrDefault(element => element is Controls.PasswordBox or Controls.TextBox { IsReadOnly: false });
        var ok = new Controls.Button {
            Content = accept, Padding = new Thickness(14, 7, 14, 7), IsDefault = field != null,
            Margin = new Thickness(0, 0, 8, 0), Cursor = Cursors.Arrow
        };
        var cancel = new Controls.Button {
            Content = UserLanguage.Text("Cancelar"), Padding = new Thickness(14, 7, 14, 7),
            IsCancel = true, IsDefault = field == null, Cursor = Cursors.Arrow
        };
        ok.Click += (_, _) => DialogResult = true;
        cancel.Click += (_, _) => DialogResult = false;
        buttons.Children.Add(ok);
        buttons.Children.Add(cancel);
        content.Children.Add(buttons);
        Content = content;

        // A native modal owns cursor handling instead of inheriting WebView2's cursor.
        SourceInitialized += (_, _) => {
            if (PresentationSource.FromVisual(this) is HwndSource source)
                source.AddHook((IntPtr hwnd, int message, IntPtr wParam, IntPtr lParam, ref bool handled) => {
                    if (message == WmSetCursor) {
                        EnsureVisibleCursor();
                        handled = true;
                        return new IntPtr(1);
                    }
                    return IntPtr.Zero;
                });
        };
        Loaded += (_, _) => { Activate(); (field ?? cancel).Focus(); EnsureVisibleCursor(); };
        Activated += (_, _) => EnsureVisibleCursor();
    }

    private static Media.SolidColorBrush Brush(byte level) => new(Media.Color.FromRgb(level, level, level));

    private static Controls.TextBlock Paragraph(string text) => new() {
        Text = text, Margin = new Thickness(0, 12, 0, 10), TextWrapping = TextWrapping.Wrap
    };

    private static Controls.TextBox FingerprintBox(string fingerprint) => new() {
        Text = fingerprint, IsReadOnly = true, TextWrapping = TextWrapping.Wrap,
        FontFamily = new Media.FontFamily("Consolas"), Padding = new Thickness(10),
        Background = Brush(24), Foreground = Media.Brushes.WhiteSmoke,
        BorderBrush = Media.Brushes.DimGray, Cursor = Cursors.Arrow
    };

    /// <param name="known">Huella guardada que ya no coincide, o null en la primera conexión.</param>
    internal static bool ConfirmHost(Window owner, string destination, string fingerprint, string? known)
    {
        var title = UserLanguage.Text("Verificar identidad SSH");
        return Show(known == null
            ? new SshDialog(owner, title, UserLanguage.Text("Primera conexión a") + " " + destination, UserLanguage.Text("Confiar y conectar"),
                Paragraph(UserLanguage.Text("Verifica esta huella con el administrador antes de confiar en el servidor.")), FingerprintBox(fingerprint))
            : new SshDialog(owner, title, UserLanguage.Text("Cambió la identidad de") + " " + destination, UserLanguage.Text("Reemplazar huella y conectar"),
                Paragraph(UserLanguage.Text("El servidor presenta una huella distinta de la guardada. Puede deberse a una reinstalación o a que alguien intercepta la conexión. Continúa solo si el administrador confirma la huella nueva.")),
                Paragraph(UserLanguage.Text("Huella guardada")), FingerprintBox(known),
                Paragraph(UserLanguage.Text("Huella nueva")), FingerprintBox(fingerprint)));
    }

    /// <summary>Devuelve null si el usuario cancela. La respuesta no se guarda.</summary>
    internal static string? Ask(Window owner, string destination, string question, bool echo)
    {
        // El texto puede provenir del servidor: se muestra como texto simple y acotado.
        var message = Paragraph(question.Length > 1000 ? question[..1000] + "…" : question);
        Controls.Control field = echo ? new Controls.TextBox() : new Controls.PasswordBox();
        field.Padding = new Thickness(8);
        field.Background = Brush(24);
        field.Foreground = Media.Brushes.WhiteSmoke;
        field.BorderBrush = Media.Brushes.DimGray;
        System.Windows.Automation.AutomationProperties.SetLabeledBy(field, message);
        if (!Show(new SshDialog(owner, UserLanguage.Text("Autenticación SSH"), destination, UserLanguage.Text("Continuar"), message, field))) return null;
        return field is Controls.PasswordBox secret ? secret.Password : ((Controls.TextBox)field).Text;
    }

    private static bool Show(SshDialog dialog)
    {
        dialog.Owner.Dispatcher.VerifyAccess();
        var previous = System.Windows.Input.Mouse.OverrideCursor;
        try {
            System.Windows.Input.Mouse.OverrideCursor = Cursors.Arrow;
            return dialog.ShowDialog() == true;
        }
        finally {
            System.Windows.Input.Mouse.OverrideCursor = previous;
            System.Windows.Input.Mouse.UpdateCursor();
            EnsureVisibleCursor();
        }
    }
}
