// Windows .NET Framework. Only the tunnel child receives the decrypted credential.
using System;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Windows.Forms;

internal sealed class ServerPanel : Form
{
    const string PublicUrl = "https://dreadwake.cloud/";
    const string Game = "http://127.0.0.1:8736/";
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Key = Path.Combine(Root, "tunnel.bin");
    static readonly string Preferences = Path.Combine(Root, "panel.ini");
    static readonly Color Gold = Color.FromArgb(242,204,132), Teal = Color.FromArgb(80,234,205);
    static readonly Color Red = Color.FromArgb(255,139,120), Muted = Color.FromArgb(167,193,196);
    static readonly Color Ocean = Color.FromArgb(9,24,33);
    readonly string[] paths = File.ReadAllLines(Path.Combine(Root, "launcher.ini"));
    readonly NotifyIcon tray = new NotifyIcon();
    readonly System.Windows.Forms.Timer clock = new System.Windows.Forms.Timer();
    readonly EventWaitHandle restore;
    readonly Stopwatch runtime = new Stopwatch();
    readonly Icon amber = AnchorIcon(Gold), green = AnchorIcon(Teal), red = AnchorIcon(Red);
    readonly Label state, detail, counters, notice;
    readonly CheckBox internet, minimized;
    readonly Button play, copy, retry;
    Process game, tunnel;
    volatile string status, failure;
    volatile bool backupError;
    bool quitting, checking, online;
    int generation;
    DateTime nextCheck, nextLaunch;

    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr hIcon);
    static Icon AnchorIcon(Color badge)
    {
        using (var bitmap = new Bitmap(64,64))
        using (var g = Graphics.FromImage(bitmap))
        using (var outline = new Pen(Gold,3))
        using (var metal = new Pen(Gold,5))
        using (var dark = new SolidBrush(Ocean))
        using (var light = new SolidBrush(badge))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.FillEllipse(dark,1,1,61,61);
            g.DrawEllipse(outline,3,3,57,57);
            g.DrawEllipse(outline,26,10,11,11);
            g.DrawLine(metal,31,21,31,50);
            g.DrawLine(metal,18,27,44,27);
            g.DrawArc(metal,15,16,32,33,18,144);
            g.FillEllipse(dark,39,39,25,25);
            g.FillEllipse(light,43,43,18,18);
            IntPtr h = bitmap.GetHicon();
            try { return (Icon)Icon.FromHandle(h).Clone(); }
            finally { DestroyIcon(h); }
        }
    }

    [STAThread]
    static void Main(string[] args)
    {
        if (args.Length == 1 && args[0] == "--icon")
        {
            using (var stream = File.Create(Path.Combine(Root, "server.ico")))
            using (var icon = AnchorIcon(Teal)) icon.Save(stream);
            return;
        }
        bool first;
        using (var signal = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\DreadwakeServer.Show", out first))
        {
            if (!first) { signal.Set(); return; }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
            using (var panel = new ServerPanel(signal)) Application.Run(panel);
        }
    }

    Label Line(string text, int y, int h, float size, Color ink, bool bold = false)
    {
        var label = new Label { Text = text, ForeColor = ink, Font = new Font("Segoe UI",size,
            bold ? FontStyle.Bold : FontStyle.Regular), TextAlign = ContentAlignment.MiddleLeft };
        label.SetBounds(28,y,428,h);
        Controls.Add(label);
        return label;
    }

    Button ActionButton(string caption, int x, int y, int w, Color ink, EventHandler handler)
    {
        var b = new Button { Text = caption, FlatStyle = FlatStyle.Flat, ForeColor = ink,
            BackColor = Color.FromArgb(16,45,54), Cursor = Cursors.Hand };
        b.FlatAppearance.BorderColor = Color.FromArgb(53,95,98);
        b.SetBounds(x,y,w,39);
        b.Click += handler;
        Controls.Add(b);
        return b;
    }

    CheckBox Option(string caption, int y, bool value)
    {
        var c = new CheckBox { Text = caption, Checked = value, ForeColor = Color.WhiteSmoke };
        c.SetBounds(28,y,425,30);
        Controls.Add(c);
        return c;
    }

    ServerPanel(EventWaitHandle signal)
    {
        restore = signal;
        Text = "Dreadwake Server";
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleDimensions = new SizeF(96,96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(480,436);
        BackColor = Ocean;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        Font = new Font("Segoe UI",10);
        Icon = amber;
        Line("D R E A D W A K E     /     S E R V E R",14,34,12,Gold,true);
        state = Line("Startar spelvärlden …",52,44,19,Gold,true);
        detail = Line("dreadwake.cloud",98,30,11,Muted);
        counters = Line("",131,30,11,Color.WhiteSmoke);
        play = ActionButton("Spela lokalt",28,173,131,Teal,delegate { OpenGame(); });
        copy = ActionButton("Kopiera länk",171,173,134,Gold,delegate {
            try { Clipboard.SetText(PublicUrl); notice.Text = "Speladressen har kopierats."; }
            catch (ExternalException) { notice.Text = PublicUrl; }
        });
        ActionButton("Öppna data",317,173,135,Muted,delegate {
            string folder = Path.Combine(Root,"World");
            if (Directory.Exists(folder)) Process.Start("explorer.exe","\"" + folder + "\"");
        });
        string[] settings = File.Exists(Preferences) ? File.ReadAllLines(Preferences) : new string[0];
        internet = Option("Tillåt spel via dreadwake.cloud",232,Array.IndexOf(settings,"offline") < 0);
        minimized = Option("Starta minimerad vid klockan",263,Array.IndexOf(settings,"hide") >= 0);
        notice = Line("Krysset minimerar panelen. Servern fortsätter köra.",299,49,9.5f,Muted);
        ActionButton("Minimera",28,366,119,Color.WhiteSmoke,delegate { Hide(); });
        retry = ActionButton("Försök igen",159,366,124,Gold,delegate { StartGame(); });
        ActionButton("Stäng av servern",295,366,157,Red,delegate { Stop(); });
        internet.CheckedChanged += delegate { SaveOptions(); if (!internet.Checked) Disconnect(); TickPanel(); };
        minimized.CheckedChanged += delegate { SaveOptions(); };
        var menu = new ContextMenuStrip();
        menu.Items.Add("Visa serverpanelen",null,delegate { RestorePanel(); });
        menu.Items.Add("Spela lokalt",null,delegate { OpenGame(); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("Stäng av servern",null,delegate { Stop(); });
        tray.ContextMenuStrip = menu;
        tray.Icon = amber;
        tray.Text = "Dreadwake • Startar";
        tray.MouseClick += delegate(object sender, MouseEventArgs e) {
            if (e.Button == MouseButtons.Left) RestorePanel();
        };
        tray.Visible = true;
        Resize += delegate { if (WindowState == FormWindowState.Minimized) Hide(); };
        FormClosing += delegate(object sender, FormClosingEventArgs e) {
            if (!quitting && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); }
            else Shutdown();
        };
        Shown += delegate { StartGame(); if (minimized.Checked) Hide(); };
        clock.Interval = 500;
        clock.Tick += delegate { TickPanel(); };
        clock.Start();
    }

    void SaveOptions()
    {
        try {
            File.WriteAllLines(Preferences, new[] { internet.Checked ? "online" : "offline",
                minimized.Checked ? "hide" : "show" });
        } catch (IOException) { notice.Text = "Det gick inte att spara inställningarna."; }
    }
    void RestorePanel() { Show(); WindowState = FormWindowState.Normal; Activate(); }
    void OpenGame() { if (play.Enabled) Process.Start(Game); }
    static bool Alive(Process p) { return p != null && !p.HasExited; }

    void StartGame()
    {
        if (Alive(game)) return;
        if (game != null) { game.Dispose(); game = null; }
        Disconnect();
        status = failure = null;
        backupError = false;
        try {
            var start = new ProcessStartInfo(paths[1], "-B -u server.py --hosted --managed") {
                WorkingDirectory = paths[0], UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true
            };
            start.EnvironmentVariables["DREADWAKE_DATA"] = Path.Combine(Root, "World");
            start.EnvironmentVariables["PYTHONIOENCODING"] = "utf-8";
            game = Process.Start(start);
            game.OutputDataReceived += delegate(object sender, DataReceivedEventArgs e) {
                if (sender != game || e.Data == null) return;
                if (e.Data.StartsWith("DW_STATUS ")) status = e.Data;
                if (e.Data == "DW_BACKUP_ERROR") backupError = true;
            };
            game.ErrorDataReceived += delegate(object sender, DataReceivedEventArgs e) {
                if (sender == game && e.Data != null && e.Data.Contains("Cannot listen"))
                    failure = "Port 8736 används redan.";
            };
            game.BeginOutputReadLine();
            game.BeginErrorReadLine();
            runtime.Restart();
        } catch (Exception) { failure = "Kontrollera sökvägarna till Python och spelet."; }
        TickPanel();
    }

    void Disconnect()
    {
        generation++;
        online = false;
        nextLaunch = nextCheck = DateTime.MinValue;
        if (tunnel == null) return;
        try { if (Alive(tunnel)) { tunnel.Kill(); tunnel.WaitForExit(2000); } }
        catch (InvalidOperationException) { }
        tunnel.Dispose();
        tunnel = null;
    }

    void Connect()
    {
        Disconnect();
        nextLaunch = DateTime.UtcNow.AddSeconds(15);
        try {
            var start = new ProcessStartInfo(paths[2], "tunnel --no-autoupdate --metrics 127.0.0.1:0 run") {
                WorkingDirectory = Root, UseShellExecute = false, CreateNoWindow = true,
                RedirectStandardError = true, RedirectStandardOutput = true
            };
            byte[] bytes = ProtectedData.Unprotect(File.ReadAllBytes(Key), null, DataProtectionScope.CurrentUser);
            start.EnvironmentVariables["TUNNEL_TOKEN"] = Encoding.ASCII.GetString(bytes);
            Array.Clear(bytes, 0, bytes.Length);
            tunnel = Process.Start(start);
            start.EnvironmentVariables.Remove("TUNNEL_TOKEN");
            tunnel.BeginOutputReadLine();
            tunnel.BeginErrorReadLine();
            nextCheck = DateTime.UtcNow.AddSeconds(2);
        } catch (Exception) { notice.Text = "Kontrollera cloudflared och tunnelnyckeln för det här kontot."; }
    }

    void Verify(string instance)
    {
        checking = true;
        int attempt = generation;
        ThreadPool.QueueUserWorkItem(delegate {
            bool ok = false;
            try {
                var request = (HttpWebRequest)WebRequest.Create(PublicUrl + "storage");
                request.AllowAutoRedirect = false;
                request.Timeout = request.ReadWriteTimeout = 5500;
                request.UserAgent = "DreadwakeServer/1.0";
                using (var response = request.GetResponse())
                using (var reader = new StreamReader(response.GetResponseStream())) {
                    var buf = new char[1024];
                    string json = new string(buf, 0, reader.ReadBlock(buf, 0, buf.Length));
                    ok = json.Contains("\"" + instance + "\"") && json.Contains("\"accounts\": true");
                }
            } catch (Exception) { }
            try {
                BeginInvoke((Action)delegate {
                    checking = false;
                    if (generation != attempt) return;
                    online = ok;
                    nextCheck = DateTime.UtcNow.AddSeconds(ok ? 30 : 8);
                });
            } catch (InvalidOperationException) { }
        });
    }

    void ShowState(string label, string description, Icon icon, Color ink)
    {
        if (tray.Icon != icon) { tray.Icon = icon; Icon = icon; }
        if (state.Text != label) { tray.Text = "Dreadwake • " + label; state.Text = label; state.ForeColor = ink; }
        detail.Text = description;
        copy.Enabled = online;
    }

    void TickPanel()
    {
        if (quitting) return;
        if (restore.WaitOne(0)) RestorePanel();
        retry.Visible = !Alive(game);
        string info = status;
        play.Enabled = Alive(game) && info != null;
        if (!play.Enabled) {
            if (tunnel != null) Disconnect();
            counters.Text = "";
            if (!Alive(game)) ShowState("Servern är avstängd", failure ?? "Kontrollera spelmappen och databasen.", red, Red);
            else ShowState("Startar spelvärlden …", "Förbereder konton och ranking", amber, Gold);
            return;
        }
        var values = info.Split(' ');
        counters.Text = "Spelare   " + values[2] + "      •      Matcher   " + values[3] +
            "      •      Drifttid   " + (int)runtime.Elapsed.TotalHours + runtime.Elapsed.ToString(@"\:mm\:ss");
        if (backupError) notice.Text = "Säkerhetskopieringen misslyckades. Kontrollera ledigt utrymme.";
        if (!internet.Checked || !File.Exists(Key)) {
            if (tunnel != null) Disconnect();
            ShowState("Bara lokalt", internet.Checked ? "Väntar på tunnelnyckeln" : Game, amber, Gold);
            return;
        }
        if (!Alive(tunnel) && DateTime.UtcNow >= nextLaunch) Connect();
        if (!Alive(tunnel)) {
            online = false;
            ShowState("Ansluter igen …", "Spelet körs lokalt. Nytt försök inom 15 sekunder.", amber, Gold);
            return;
        }
        if (!checking && DateTime.UtcNow >= nextCheck) Verify(values[1]);
        if (online) ShowState("Online", "dreadwake.cloud    •    Inloggning och ranking", green, Teal);
        else ShowState("Spelet körs lokalt", "Väntar på svar från dreadwake.cloud …", amber, Gold);
    }

    void Stop()
    {
        if (status != null && Alive(game) && status.Split(' ')[2] != "0" &&
            MessageBox.Show("Det finns spelare anslutna. Avsluta pågående matcher och stäng av servern?",
                Text, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) != DialogResult.Yes)
            return;
        Shutdown();
        Close();
    }
    void Shutdown()
    {
        if (quitting) return;
        quitting = true;
        clock.Stop();
        Disconnect();
        if (Alive(game)) {
            try { game.StandardInput.WriteLine("stop"); game.StandardInput.Close(); }
            catch (IOException) { }
            if (!game.WaitForExit(8000)) {
                try { game.Kill(); } catch (InvalidOperationException) { }
            }
        }
        if (game != null) game.Dispose();
        tray.Visible = false;
        tray.Dispose();
        clock.Dispose();
    }
}
