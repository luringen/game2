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
using System.Linq;
using System.Web.Script.Serialization;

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

    sealed class Visit
    {
        public string name {get;set;}
        public string hero {get;set;}
        public string place {get;set;}
        public bool account {get;set;}
        public bool local {get;set;}
        public bool arena {get;set;}
        public bool waiting {get;set;}
        public int rounds {get;set;}
        public int played {get;set;}
        public int party {get;set;}
        public int gold {get;set;}
        public int level {get;set;}
        public int humans {get;set;}
        public long start {get;set;}
        public long end {get;set;}
        public object[][] transitions {get;set;}
    }
    sealed class Roster : ListView
    {
        public Roster()
        {
            DoubleBuffered=true;
            OwnerDraw=true;
            DrawSubItem+=delegate(object sender,DrawListViewSubItemEventArgs e) {
                bool on=e.Item.Selected;
                using(var brush=new SolidBrush(on?Color.FromArgb(25,77,83):e.Item.BackColor))
                    e.Graphics.FillRectangle(brush,e.Bounds);
                var rect=e.Bounds;
                rect.Inflate(-5,0);
                TextRenderer.DrawText(e.Graphics,e.SubItem.Text,Font,rect,e.SubItem.ForeColor,
                    TextFormatFlags.NoPrefix|TextFormatFlags.VerticalCenter|TextFormatFlags.EndEllipsis|TextFormatFlags.SingleLine);
            };
        }
    }
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 8388608 };
    volatile string liveData, historyData;
    volatile bool logError;
    string lastLive, lastHistory;
    Visit[] live = new Visit[0], past = new Visit[0];
    readonly Label[] metrics = new Label[4], notes = new Label[4];
    readonly Roster table = new Roster();
    readonly Button current, history, pause, restart;
    readonly TextBox search = new TextBox();
    readonly Label empty, profile, facts, trail, foot, timeHeader;
    readonly Color surface = Color.FromArgb(15,38,50), raised = Color.FromArgb(22,51,63);
    bool showingHistory, paused, restarting;
    bool refreshList = true;
    static readonly DateTime Epoch = new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc);

    Label Caption(string text,int x,int y,int width,int h,float size,Color ink,bool bold=false)
    {
        var c = Line(text,y,h,size,ink,bold);
        c.Left=x; c.Width=width; c.AutoEllipsis=true; c.UseMnemonic=false;
        return c;
    }
    void Card(int i,string title, Color ink)
    {
        int x=24+i*251;
        var panel=new Panel { BackColor=surface };
        panel.SetBounds(x,99,238,95);
        Controls.Add(panel);
        var accent=new Panel { BackColor=ink };
        accent.SetBounds(0,0,3,95);
        panel.Controls.Add(accent);
        var label=new Label { Text=title,ForeColor=Muted,Font=new Font("Segoe UI",8.5f,FontStyle.Bold) };
        label.SetBounds(16,10,212,17);
        metrics[i]=new Label { Text="–",ForeColor=ink,Font=new Font("Segoe UI",20,FontStyle.Bold) };
        metrics[i].SetBounds(14,26,214,39);
        notes[i]=new Label { ForeColor=Color.WhiteSmoke,Font=new Font("Segoe UI",9) };
        notes[i].SetBounds(16,66,214,22);
        panel.Controls.AddRange(new Control[]{label,metrics[i],notes[i]});
    }
    static string Duration(long seconds)
    {
        var t=TimeSpan.FromSeconds(Math.Max(0,seconds));
        return ((int)t.TotalHours).ToString("00")+t.ToString(@"\:mm\:ss");
    }
    static string LocalStamp(long t) { return Epoch.AddSeconds(t).ToLocalTime().ToString("dd MMM  HH:mm:ss"); }
    static string Display(string s) { return string.IsNullOrEmpty(s) ? "–" : s; }

    void SelectPage(bool archive)
    {
        showingHistory=archive;
        history.BackColor=archive?Color.FromArgb(26,79,81):surface;
        current.BackColor=archive?surface:Color.FromArgb(26,79,81);
        timeHeader.Text=archive?"AVSLUTAT":"ANSLUTEN";
        refreshList=true;
        RefreshRows();
    }

    void Inspect()
    {
        var v=table.SelectedItems.Count==0 ? null : table.SelectedItems[0].Tag as Visit;
        if (v==null) {
            profile.Text="Spelarinfo";
            facts.Text="Välj en spelare för att se besöket.";
            trail.Text="Endast anslutna spelare räknas.\n\nDatorstyrda motståndare och reserverade platser ingår aldrig.";
            return;
        }
        profile.Text=v.name;
        facts.Text=(v.account?"Konto":"Gäst")+"   /   "+(v.local?"Lokalt":"dreadwake.cloud")+"   /   "+(v.party>1?"Grupp "+v.party:"Solo")+
            "\nIn    "+LocalStamp(v.start)+(showingHistory?"\nUt   "+LocalStamp(v.end):"\nTid   "+Duration(v.end-v.start))+
            "\n"+v.rounds+(v.rounds==1?" match":" matcher")+"    •    "+Duration(v.played)+" i match"+
            (v.level>0?"\nNivå "+v.level+"   •   "+v.gold+" guld   •   "+v.humans+" spelare":"");
        var lines=new StringBuilder();
        if(v.transitions!=null)
            foreach(var change in v.transitions.Reverse().Take(5))
                lines.AppendLine(Duration(Convert.ToInt64(change[0])-v.start)+"    "+change[1]);
        trail.Text=lines.ToString();
    }

    void RefreshRows()
    {
        string a=liveData,b=historyData;
        if(!refreshList && a==lastLive && b==lastHistory)return;
        bool redraw=refreshList || (showingHistory?b!=lastHistory:a!=lastLive);
        try {
            if(!ReferenceEquals(a,lastLive))live=a==null?new Visit[0]:json.Deserialize<Visit[]>(a);
            if(!ReferenceEquals(b,lastHistory))past=b==null?new Visit[0]:json.Deserialize<Visit[]>(b);
        } catch(Exception) { logError=true; return; }
        lastLive=a;lastHistory=b;
        refreshList=false;
        int guests=live.Count(v=>!v.account);
        var day=live.Concat(past).Where(v=>Epoch.AddSeconds(v.start).ToLocalTime().Date==DateTime.Today).ToArray();
        metrics[0].Text=live.Length.ToString();notes[0].Text=(live.Length-guests)+(live.Length-guests==1?" konto":" konton")+"   /   "+guests+(guests==1?" gäst":" gäster");
        metrics[1].Text=live.Count(v=>v.arena).ToString();
        notes[1].Text=live.Count(v=>v.waiting)+" i kö   /   "+live.Count(v=>v.place=="Practice Range")+" tränar";
        metrics[2].Text=day.Length.ToString();
        notes[2].Text=day.Count(v=>!v.local)+" via dreadwake.cloud";
        metrics[3].Text=Duration(day.Sum(v=>(long)v.played));
        notes[3].Text="Summerad tid i match";
        current.Text="Anslutna  ·  "+live.Length;
        history.Text="Historik  ·  "+past.Length;
        if(!redraw)return;
        var list=showingHistory?past:live;
        string query=search.Text.Trim();
        var rows=list.Where(v=>(v.name+" "+v.hero+" "+v.place+" "+(v.account?"konto":"gäst")+" "+(v.local?"lokalt":"online"))
                        .IndexOf(query,StringComparison.OrdinalIgnoreCase)>=0).ToArray();
        var prev=table.SelectedItems.Count==0 ? null : table.SelectedItems[0].Tag as Visit;
        int selected=0;
        table.BeginUpdate();
        try {
            while(table.Items.Count>rows.Length)table.Items.RemoveAt(table.Items.Count-1);
            for(int i=0;i<rows.Length;i++) {
                var v=rows[i];
                if(prev!=null&&v.start==prev.start&&v.name==prev.name)selected=i;
                var values=new[]{v.name, v.account?"Konto":"Gäst",v.place, Display(v.hero),
                    Epoch.AddSeconds(showingHistory?v.end:v.start).ToLocalTime().ToString(showingHistory?"dd/MM HH:mm":"HH:mm:ss"),Duration(v.end-v.start)};
                if(i==table.Items.Count)table.Items.Add(new ListViewItem(values));
                var item=table.Items[i];
                for(int n=0;n<values.Length;n++) if(item.SubItems[n].Text!=values[n])item.SubItems[n].Text=values[n];
                item.Tag=v; item.BackColor=i%2==0?surface:raised;
                item.UseItemStyleForSubItems=false;
                item.SubItems[1].ForeColor=v.account?Gold:Muted;
                item.SubItems[2].ForeColor=v.arena?Teal:Color.WhiteSmoke;
            }
            if(rows.Length>0)table.Items[selected].Selected=true;
        } finally {table.EndUpdate();}
        empty.Visible=rows.Length==0;
        empty.Text=query!=""?"Inga träffar":showingHistory?"Inga avslutade besök ännu":"Inga spelare anslutna just nu";
        foot.Text="Visar "+rows.Length+" av "+list.Length+(showingHistory?" besök     •     Sparas lokalt i 30 dagar, max 500 besök":" spelare     •     Uppdateras varannan sekund");
        Inspect();
    }

    void PauseLogins()
    {
        if(!Alive(game))return;
        try {
            game.StandardInput.WriteLine(paused?"open":"pause");
            game.StandardInput.Flush();
            pause.Enabled=false;
            notice.Text=paused?"Öppnar för nya spelare …":"Pågående sessioner och återanslutningar fortsätter.";
        } catch(IOException) {notice.Text="Servern svarar inte.";}
    }

    void RestartEmpty()
    {
        if(!Alive(game)||status==null||restarting)return;
        if(MessageBox.Show("Starta om den lediga servern? Nya inloggningar öppnas vid start.",Text,
           MessageBoxButtons.YesNo, MessageBoxIcon.Question)!=DialogResult.Yes)return;
        try {
            restarting=true;
            game.StandardInput.WriteLine("restart");
            game.StandardInput.Flush();
            notice.Text="Kontrollerar att servern fortfarande är ledig …";
        } catch(IOException) {restarting=false;}
    }

    ServerPanel(EventWaitHandle signal)
    {
        restore = signal;
        Text = "Dreadwake Server";
        StartPosition = FormStartPosition.CenterScreen;
        AutoScaleDimensions = new SizeF(96,96);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(1039,692);
        BackColor = Ocean;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        Font = new Font("Segoe UI",10);
        Icon = amber;
        Caption("D R E A D W A K E     /     S E R V E R",24,12,322,22,10,Gold,true);
        state=Caption("Startar spelvärlden …",22,34,340,43,19,Gold,true);
        detail=Caption("dreadwake.cloud",361,15,440,25,10,Muted);
        counters=Caption("",361,43,440,28,10,Color.WhiteSmoke);
        play=ActionButton("Spela lokalt",786,24,112,Teal,delegate{OpenGame();});
        copy=ActionButton("Kopiera länk",906,24,109,Gold,delegate{
            try {Clipboard.SetText(PublicUrl); notice.Text="Speladressen har kopierats.";}
            catch(ExternalException) {notice.Text=PublicUrl;}
        });
        Card(0,"ONLINE NU",Teal);
        Card(1,"SPELARE I MATCH",Color.FromArgb(132,193,255));
        Card(2,"BESÖK IDAG",Gold);
        Card(3,"SPELTID FÖR DAGENS BESÖK",Color.FromArgb(202,180,255));
        current=ActionButton("Anslutna",24,213,135,Teal,delegate{SelectPage(false);});
        history=ActionButton("Historik",167,213,132,Teal,delegate{SelectPage(true);});
        Caption("Sök",435,216,40,30,10,Muted);
        var searchBox=new Panel{BackColor=raised};
        searchBox.SetBounds(475,217,237,31);Controls.Add(searchBox);
        search.SetBounds(7,6,223,20);
        search.BackColor=raised; search.ForeColor=Color.WhiteSmoke; search.BorderStyle=BorderStyle.None;
        search.AccessibleName="Sök på spelare, hjälte, aktivitet eller kontotyp";
        searchBox.Controls.Add(search);
        table.SetBounds(24,292,688,207);
        table.View=View.Details;
        table.ForeColor=Color.WhiteSmoke;table.BackColor=surface;
        table.HeaderStyle=ColumnHeaderStyle.None;table.BorderStyle=BorderStyle.None;
        table.FullRowSelect=true;table.HideSelection=false;table.MultiSelect=false;
        table.Font=new Font("Segoe UI",9.5f);
        table.SmallImageList=new ImageList {ImageSize=new Size(1,32)};
        string[] titles={"SPELARE","TYP","AKTIVITET","HJÄLTE","ANSLUTEN","TID"};
        int[] widths={132,65,161,102,102,96};
        int left=28;
        for(int i=0;i<titles.Length;i++){
            var col=Caption(titles[i],left,262,widths[i],26,8.5f,Muted,true);
            if(i==4)timeHeader=col;
            table.Columns.Add(titles[i],widths[i]);left+=widths[i];
        }
        Controls.Add(table);
        empty=Caption("Inväntar servern …",24,292,688,207,12,Muted);
        empty.TextAlign=ContentAlignment.MiddleCenter;empty.BackColor=surface;empty.BringToFront();
        foot=Caption("",24,503,688,27,9,Muted);
        var side=new Panel{BackColor=surface};
        side.SetBounds(729,213,286,314);Controls.Add(side);
        profile=Caption("Spelarinfo",745,225,254,32,14,Gold,true);
        facts=Caption("",746,261,251,106,9.5f,Color.WhiteSmoke);
        var title=Caption("HÄNDELSER  /  TID SEDAN ANSLUTNING",746,375,264,24,8,Teal,true);
        trail=Caption("",746,401,264,114,9.5f,Muted);
        foreach(var label in new[]{profile,facts,title,trail}){
            label.Location=new Point(label.Left-side.Left,label.Top-side.Top);
            label.BackColor=surface;
            side.Controls.Add(label);
        }
        facts.TextAlign=trail.TextAlign=ContentAlignment.TopLeft;
        SelectPage(false);
        table.SelectedIndexChanged+=delegate{Inspect();};
        search.TextChanged+=delegate{refreshList=true;RefreshRows();};
        string[] settings = File.Exists(Preferences) ? File.ReadAllLines(Preferences) : new string[0];
        internet=Option("Tillåt spel via dreadwake.cloud",540,Array.IndexOf(settings,"offline")<0);
        minimized=Option("Starta minimerad",540,Array.IndexOf(settings,"hide")>=0);
        internet.SetBounds(24,540,268,30);minimized.SetBounds(301,540,183,30);
        notice=Caption("Krysset minimerar panelen. Servern fortsätter köra.",24,578,991,28,9.5f,Muted);
        pause=ActionButton("Pausa inloggning",24,625,166,Gold,delegate{PauseLogins();});
        restart=ActionButton("Starta om",200,625,123,Teal,delegate{RestartEmpty();});
        retry=ActionButton("Starta server",200,625,123,Teal,delegate{StartGame();});
        ActionButton("Öppna data",333,625,126,Muted,delegate{
            string folder=Path.Combine(Root,"World");
            if(Directory.Exists(folder))Process.Start("explorer.exe","\""+folder+"\"");
        });
        ActionButton("Minimera",708,625,123,Color.WhiteSmoke,delegate{Hide();});
        ActionButton("Stäng av servern",841,625,174,Red,delegate{Stop();});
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
        if(restarting)notice.Text="Servern har startats om.";
        Disconnect();
        status = failure = null;
        backupError = logError = restarting = false;
        liveData = null; refreshList = true;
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
                if (e.Data.StartsWith("DW_LIVE ")) liveData=e.Data.Substring(8);
                if (e.Data.StartsWith("DW_HISTORY ")) historyData=e.Data.Substring(11);
                if (e.Data=="DW_LOG_ERROR") logError=true;
                if (e.Data=="DW_BUSY") BeginInvoke((Action)delegate{restarting=false;notice.Text="Omstart avbruten. Servern används.";});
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
        if(restarting && !Alive(game)) { StartGame(); return; }
        if(!Alive(game))liveData=null;
        if(Visible)RefreshRows();
        restart.Visible = Alive(game);
        retry.Visible = !restart.Visible;
        string info = status;
        play.Enabled = Alive(game) && info != null;
        if (!play.Enabled) {
            pause.Enabled=restart.Enabled=false;
            if (tunnel != null) Disconnect();
            counters.Text = "";
            if (!Alive(game)) ShowState("Servern är avstängd", failure ?? "Kontrollera spelmappen och databasen.", red, Red);
            else ShowState("Startar spelvärlden …", "Förbereder konton och ranking", amber, Gold);
            return;
        }
        var values = info.Split(' ');
        counters.Text = "Spelare   " + values[2] + "      •      Matcher   " + values[3] +
            "      •      Drifttid   " + (int)runtime.Elapsed.TotalHours + runtime.Elapsed.ToString(@"\:mm\:ss");
        paused=values.Length>4 && values[4]=="1";
        pause.Text=paused?"Öppna inloggning":"Pausa inloggning";
        pause.Enabled=!restarting;
        restart.Enabled=!restarting && values[2]=="0" && values[3]=="0";
        if(logError)notice.Text="Besökshistoriken kunde inte läsas eller sparas. Kontrollera datamappen.";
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
        if (online && paused) ShowState("Underhåll","dreadwake.cloud    •    Nya inloggningar pausade",amber,Gold);
        else if (online) ShowState("Online", "dreadwake.cloud    •    Inloggning och ranking", green, Teal);
        else ShowState("Spelet körs lokalt", "Väntar på svar från dreadwake.cloud …", amber, Gold);
    }

    void Stop()
    {
        if (status != null && Alive(game) && (status.Split(' ')[2] != "0" || status.Split(' ')[3] != "0") &&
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
