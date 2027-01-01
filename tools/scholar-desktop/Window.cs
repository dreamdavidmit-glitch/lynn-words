using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Map = System.Collections.Generic.Dictionary<string, object>;

namespace CarePlanner
{
    internal static class Ui
    {
        internal static readonly Color Paper = Color.FromArgb(250, 248, 246);
        internal static readonly Color Ink = Color.FromArgb(49, 39, 70);
        internal static readonly Color Muted = Color.FromArgb(100, 93, 117);
        internal static readonly Color Purple = Color.FromArgb(103, 74, 164);
        internal static readonly Color Lilac = Color.FromArgb(238, 232, 251);
        internal static readonly Color Line = Color.FromArgb(228, 223, 235);
        internal static readonly Color Danger = Color.FromArgb(164, 53, 75);
        internal static readonly Color Green = Color.FromArgb(34, 119, 96);
        internal static float Scale = 1;
        static readonly Dictionary<int, Font> Fonts = new Dictionary<int, Font>();
        internal static int P(int px) { return (int)Math.Round(px * Scale); }
        internal static Font F(int px, bool bold = false)
        {
            int key = bold ? -px : px;
            if (!Fonts.ContainsKey(key))
                Fonts[key] = new Font("Microsoft YaHei UI", px * Scale,
                    bold ? FontStyle.Bold : FontStyle.Regular, GraphicsUnit.Pixel);
            return Fonts[key];
        }
        internal static T Place<T>(Control parent, T control, int x, int y, int w, int h) where T : Control
        {
            control.SetBounds(P(x), P(y), P(w), P(h));
            parent.Controls.Add(control);
            return control;
        }
        internal static Label Label(Control parent, string caption, int x, int y, int w, int h, int px, Color ink, bool bold = false)
        {
            return Place(parent, new Label { Text = caption, Font = F(px, bold), ForeColor = ink, BackColor = Color.Transparent,
                TextAlign = ContentAlignment.MiddleLeft, AutoEllipsis = true, UseMnemonic = false }, x, y, w, h);
        }
        internal static Button Button(Control parent, string text, int x, int y, int w, int h,
            EventHandler handler, bool primary = false)
        {
            var b = new SoftButton { Text = text, AccessibleName = text, Primary = primary,
                Font = F(14, primary), ForeColor = primary ? Color.White : Purple };
            b.Click += handler;
            return Place(parent, b, x, y, w, h);
        }
        internal static ComboBox Select(Control parent, string name, string[] list, int x, int y, int width)
        {
            var box = new ComboBox { Name = name, AccessibleName = name, Font = F(15),
                ForeColor = Ink, BackColor = Color.White, DropDownStyle = ComboBoxStyle.DropDownList, FlatStyle = FlatStyle.Flat };
            box.Items.AddRange(list);
            box.SelectedIndex = 0;
            return Place(parent, box, x, y, width, 32);
        }
        internal static void Round(Graphics g, Rectangle bounds, int r, Color fill, Color border)
        {
            int d = P(r * 2);
            int x = bounds.X, y = bounds.Y, right = bounds.Right - 1, bottom = bounds.Bottom - 1;
            if (bounds.Width <= d || bounds.Height <= d) return;
            using (var path = new GraphicsPath())
            using (var brush = new SolidBrush(fill))
            using (var pen = new Pen(border))
            {
                path.AddArc(x, y, d, d, 180, 90); path.AddArc(right - d, y, d, d, 270, 90);
                path.AddArc(right - d, bottom - d, d, d, 0, 90); path.AddArc(x, bottom - d, d, d, 90, 90);
                path.CloseFigure();
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.FillPath(brush, path);
                if (border != fill) g.DrawPath(pen, path);
            }
        }
        internal static void Text(Graphics g, string value, Font font, Color color, Rectangle r, bool center = false)
        {
            TextRenderer.DrawText(g, value, font, r, color, TextFormatFlags.SingleLine | TextFormatFlags.EndEllipsis |
                TextFormatFlags.NoPadding | TextFormatFlags.NoPrefix | TextFormatFlags.VerticalCenter |
                (center ? TextFormatFlags.HorizontalCenter : TextFormatFlags.Left));
        }
        internal static void AnchorRight(params Control[] controls)
        {
            foreach (var c in controls) c.Anchor = AnchorStyles.Top | AnchorStyles.Right;
        }
    }

    internal sealed class SoftButton : Button
    {
        internal bool Primary;
        bool hover;
        internal SoftButton() { FlatStyle = FlatStyle.Flat; FlatAppearance.BorderSize = 0; Cursor = Cursors.Hand; }
        protected override void OnMouseEnter(EventArgs e) { hover = true; Invalidate(); base.OnMouseEnter(e); }
        protected override void OnMouseLeave(EventArgs e) { hover = false; Invalidate(); base.OnMouseLeave(e); }
        protected override void OnPaint(PaintEventArgs e)
        {
            var bg = !Enabled ? Ui.Line : Primary ? (hover ? Color.FromArgb(81, 52, 142) : Ui.Purple)
                : (hover ? Ui.Lilac : Color.White);
            e.Graphics.Clear(Parent.BackColor);
            Ui.Round(e.Graphics, ClientRectangle, 9, bg, Focused ? Ui.Purple : Primary ? bg : Ui.Line);
            Ui.Text(e.Graphics, Text, Font, Enabled ? ForeColor : Ui.Muted, ClientRectangle, true);
            if (Focused && ShowFocusCues)
                ControlPaint.DrawFocusRectangle(e.Graphics, Rectangle.Inflate(ClientRectangle, -Ui.P(5), -Ui.P(5)));
        }
    }

    internal sealed class Sheet : Panel
    {
        internal Sheet() { DoubleBuffered = true; BackColor = Color.White; }
        protected override void OnPaint(PaintEventArgs e)
        {
            e.Graphics.Clear(Parent.BackColor);
            Ui.Round(e.Graphics, ClientRectangle, 16, BackColor, Ui.Line);
            base.OnPaint(e);
        }
    }

    internal sealed class Window : Form
    {
        readonly Panel home = new Panel();
        readonly Sheet pair = new Sheet();
        readonly DataGridView table = new DataGridView();
        readonly List<Map> visible = new List<Map>();
        Label pairHint, heading, summary, footer, notice, empty;
        TextBox key, search;
        ComboBox kind, time;
        Button connect, forget, refresh, add, bin, edit, discard;
        Service service;
        Board board;
        bool inTrash, busy;
        long session;
        Editor activeEditor;
        readonly Timer pairingCheck = new Timer { Interval = 650 };

        internal Window()
        {
            var work = Screen.PrimaryScreen.WorkingArea;
            using (var g = CreateGraphics()) Ui.Scale = Math.Min(g.DpiX / 96f,
                Math.Min(work.Width / 890f, work.Height / 690f));
            AutoScaleMode = AutoScaleMode.None;
            StartPosition = FormStartPosition.CenterScreen;
            Text = "升学规划  ·  CarePlanner";
#if ISOLATED
            Text += "  [隔离验证]";
#endif
            Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            BackColor = Ui.Paper;
            ForeColor = Ui.Ink;
            Font = Ui.F(14);
            DoubleBuffered = true;
            ClientSize = new Size(Ui.P(1040), Ui.P(672));
            MinimumSize = SizeFromClientSize(new Size(Ui.P(850), Ui.P(550)));
            if (Width > Screen.PrimaryScreen.WorkingArea.Width || Height > Screen.PrimaryScreen.WorkingArea.Height)
                WindowState = FormWindowState.Maximized;
            Header();
            Pairing();
            Dashboard();
            Resize += delegate { CenterPair(); };
            // Other GUIs and MCP can also receive a rejection. Only check the local
            // pairing snapshot; there is no background network request.
            pairingCheck.Tick += delegate { Active(session); };
            FormClosed += delegate { ++session; pairingCheck.Dispose(); };
            FormClosing += delegate(object sender, FormClosingEventArgs e) { if (busy && e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
            Shown += async delegate
            {
                if (WindowState == FormWindowState.Normal) CenterToScreen();
                CenterPair();
                if (Vault.Exists) await Connect(true);
                else key.Focus();
            };
        }

        void Header()
        {
            var bar = Ui.Place(this, new Panel { BackColor = Color.White }, 0, 0, 1040, 78);
            bar.Anchor = AnchorStyles.Left | AnchorStyles.Top | AnchorStyles.Right;
            bar.Paint += delegate(object sender, PaintEventArgs e)
            {
                var g = e.Graphics;
                Ui.Round(g, new Rectangle(Ui.P(30), Ui.P(17), Ui.P(44), Ui.P(44)), 13, Ui.Purple, Ui.Purple);
                using (var pen = new Pen(Color.White, Ui.P(2)))
                {
                    g.DrawLines(pen, new[] { new Point(Ui.P(40), Ui.P(31)), new Point(Ui.P(52), Ui.P(35)),
                        new Point(Ui.P(64), Ui.P(31)), new Point(Ui.P(64), Ui.P(46)), new Point(Ui.P(52), Ui.P(50)),
                        new Point(Ui.P(40), Ui.P(46)), new Point(Ui.P(40), Ui.P(31)) });
                    g.DrawLine(pen, Ui.P(52), Ui.P(35), Ui.P(52), Ui.P(50));
                }
                using (var pen = new Pen(Ui.Line)) g.DrawLine(pen, 0, bar.Height - 1, bar.Width, bar.Height - 1);
            };
            Ui.Label(bar, "升学规划", 86, 12, 200, 31, 21, Ui.Ink, true);
            Ui.Label(bar, "C A R E   /   P L A N N E R", 87, 43, 215, 18, 10, Ui.Purple, true);
            var web = Ui.Button(bar, "打开完整版网页", 601, 20, 138, 38, delegate { Program.OpenWeb(this); });
            var copy = Ui.Button(bar, "复制 MCP 配置", 749, 20, 143, 38, CopyConfig);
            forget = Ui.Button(bar, "解除配对", 902, 20, 108, 38, Forget);
            Ui.AnchorRight(web, copy, forget);
            forget.Visible = Vault.Exists;
        }

        void Pairing()
        {
            Ui.Place(this, pair, 175, 130, 690, 430);
            var banner = Ui.Place(pair, new Sheet { BackColor = Ui.Lilac }, 28, 26, 634, 110);
            Ui.Label(banner, "第一次使用", 22, 14, 230, 25, 14, Ui.Purple, true);
            Ui.Label(banner, "将这台电脑与 Care 配对", 20, 43, 510, 50, 27, Ui.Ink, true);
            banner.Paint += delegate(object sender, PaintEventArgs e)
            {
                var g = e.Graphics;
                using (var pen = new Pen(Color.FromArgb(161, 137, 212), Ui.P(2)) { DashStyle = DashStyle.Dot })
                    g.DrawBezier(pen, Ui.P(459), Ui.P(78), Ui.P(489), Ui.P(4), Ui.P(554), Ui.P(114), Ui.P(591), Ui.P(33));
                g.FillEllipse(Brushes.White, Ui.P(448), Ui.P(72), Ui.P(15), Ui.P(15));
                g.FillEllipse(Brushes.White, Ui.P(517), Ui.P(51), Ui.P(15), Ui.P(15));
                Ui.Text(g, "★", Ui.F(34), Color.FromArgb(208, 128, 61), new Rectangle(Ui.P(567), Ui.P(4), Ui.P(52), Ui.P(54)), true);
            };
            Ui.Label(pair, "在 David 的 Care 网页中进入「升学规划」，为这台电脑生成专用令牌。", 33, 152, 635, 31, 16, Ui.Ink);
            Ui.Label(pair, "电脑配对令牌", 34, 200, 500, 25, 14, Ui.Muted, true);
            key = Ui.Place(pair, new TextBox { Name = "deviceToken", AccessibleName = "电脑配对令牌", MaxLength = 256,
                Font = Ui.F(18), BorderStyle = BorderStyle.FixedSingle, UseSystemPasswordChar = true,
                ImeMode = ImeMode.Disable }, 35, 233, 620, 38);
            key.TextChanged += delegate
            {
                if (connect != null) connect.Text = key.TextLength == 0 && Vault.Exists ? "重试连接" : "验证并配对";
            };
            key.KeyDown += async delegate(object sender, KeyEventArgs e)
            {
                if (e.KeyCode == Keys.Enter) { e.SuppressKeyPress = true; await Connect(false); }
            };
            pairHint = Ui.Label(pair, "不用账号密码。令牌仅加密保存在当前 Windows 用户下。", 34, 274, 621, 43, 14, Ui.Muted);
            connect = Ui.Button(pair, "验证并配对", 34, 333, 189, 47, async delegate { await Connect(false); }, true);
            Ui.Label(pair, "只连接升学规划，不读取其他 Care 内容。", 246, 338, 410, 36, 14, Ui.Muted);
        }
        void CenterPair()
        {
            pair.Location = new Point((ClientSize.Width - pair.Width) / 2,
                Math.Max(Ui.P(86), Ui.P(39) + (ClientSize.Height - pair.Height) / 2));
        }

        void Dashboard()
        {
            Ui.Place(this, home, 30, 95, 980, 562);
            home.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            home.Visible = false;
            heading = Ui.Label(home, "我的规划", 0, 0, 260, 41, 26, Ui.Ink, true);
            summary = Ui.Label(home, "", 1, 42, 440, 27, 14, Ui.Muted);
            refresh = Ui.Button(home, "刷新", 724, 13, 91, 43, async delegate { await RefreshBoard(); });
            add = Ui.Button(home, "＋  新建规划", 825, 13, 155, 43, delegate { Edit(true); }, true);
            Ui.AnchorRight(refresh, add);
            var filters = Ui.Place(home, new Sheet { BackColor = Ui.Lilac }, 0, 80, 980, 65);
            filters.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right;
            kind = Ui.Select(filters, "类别", new[] { "全部类别" }.Concat(Planner.Names).ToArray(), 15, 18, 140);
            time = Ui.Select(filters, "时间", new[] { "全部时间", "今天", "未来 7 天", "本月", "已过期未完成", "未定日期" }, 166, 18, 155);
            Ui.Label(filters, "搜索", 340, 15, 52, 34, 14, Ui.Muted, true);
            search = Ui.Place(filters, new TextBox { Name = "search", AccessibleName = "搜索规划", MaxLength = 160,
                BorderStyle = BorderStyle.FixedSingle, Font = Ui.F(16), ForeColor = Ui.Ink }, 389, 18, 407, 29);
            search.Anchor = AnchorStyles.Left | AnchorStyles.Top | AnchorStyles.Right;
            bin = Ui.Button(filters, "回收站", 810, 13, 155, 39, delegate
            {
                inTrash = !inTrash;
                ResetFilters();
                ShowItems(null);
            });
            Ui.AnchorRight(bin);
            kind.SelectedIndexChanged += delegate { ShowItems(null); };
            time.SelectedIndexChanged += delegate { ShowItems(null); };
            search.TextChanged += delegate { ShowItems(null); };

            Ui.Place(home, table, 0, 159, 980, 311);
            table.Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Bottom;
            table.Name = "plans";
            table.AccessibleName = "规划列表";
            table.ReadOnly = true;
            table.AutoGenerateColumns = false;
            table.AllowUserToAddRows = table.AllowUserToDeleteRows = table.AllowUserToResizeRows = false;
            table.MultiSelect = table.RowHeadersVisible = table.EnableHeadersVisualStyles = false;
            table.BorderStyle = BorderStyle.None;
            table.BackgroundColor = Color.White;
            table.CellBorderStyle = DataGridViewCellBorderStyle.SingleHorizontal;
            table.GridColor = Ui.Line;
            table.ColumnHeadersBorderStyle = DataGridViewHeaderBorderStyle.None;
            table.ColumnHeadersHeightSizeMode = DataGridViewColumnHeadersHeightSizeMode.DisableResizing;
            table.ColumnHeadersHeight = Ui.P(38);
            table.ColumnHeadersDefaultCellStyle = new DataGridViewCellStyle { Font = Ui.F(13, true), ForeColor = Ui.Muted,
                BackColor = Color.FromArgb(244, 241, 246), Alignment = DataGridViewContentAlignment.MiddleLeft,
                Padding = new Padding(Ui.P(13), 0, 0, 0) };
            table.DefaultCellStyle = new DataGridViewCellStyle { Font = Ui.F(15), BackColor = Color.White, ForeColor = Ui.Ink,
                SelectionBackColor = Color.FromArgb(245, 240, 255), SelectionForeColor = Ui.Ink };
            table.SelectionMode = DataGridViewSelectionMode.FullRowSelect;
            table.RowTemplate.Height = Ui.P(54);
            var titles = new[] { "类别", "规划与地点", "日期与时间", "状态", "进度" };
            int[] widths = { 98, 310, 182, 118, 146 };
            for (int i = 0; i < titles.Length; i++)
                table.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = titles[i], Name = titles[i],
                    Width = Ui.P(widths[i]), AutoSizeMode = i == 1 ? DataGridViewAutoSizeColumnMode.Fill :
                        DataGridViewAutoSizeColumnMode.None, SortMode = DataGridViewColumnSortMode.NotSortable,
                    Resizable = DataGridViewTriState.False });
            table.CellPainting += Cell;
            table.CellDoubleClick += delegate(object sender, DataGridViewCellEventArgs e) { if (e.RowIndex >= 0 && !inTrash) Edit(false); };
            table.SelectionChanged += delegate { Actions(); };
            table.KeyDown += delegate(object sender, KeyEventArgs e)
            {
                if (e.KeyCode == Keys.Enter && edit.Enabled) { e.SuppressKeyPress = true; edit.PerformClick(); }
                if (e.KeyCode == Keys.Delete && discard.Enabled && !inTrash) { e.SuppressKeyPress = true; discard.PerformClick(); }
            };
            empty = Ui.Label(table, "", 10, 47, 960, 205, 16, Ui.Muted);
            empty.TextAlign = ContentAlignment.MiddleCenter;
            empty.Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right;
            footer = Ui.Label(home, "", 1, 483, 458, 30, 14, Ui.Muted);
            notice = Ui.Label(home, "", 1, 522, 972, 38, 14, Ui.Purple);
            footer.Anchor = AnchorStyles.Left | AnchorStyles.Bottom;
            notice.Anchor = AnchorStyles.Left | AnchorStyles.Right | AnchorStyles.Bottom;
            discard = Ui.Button(home, "移入回收站", 703, 480, 133, 39, async delegate { await RecycleAsync(false); });
            discard.ForeColor = Ui.Danger;
            edit = Ui.Button(home, "编辑详情", 846, 480, 134, 39, async delegate
            {
                if (inTrash) await RecycleAsync(true); else Edit(false);
            }, true);
            edit.Anchor = discard.Anchor = AnchorStyles.Right | AnchorStyles.Bottom;
        }

        void Cell(object sender, DataGridViewCellPaintingEventArgs e)
        {
            if (e.RowIndex < 0 || e.RowIndex >= visible.Count || e.ColumnIndex < 0) return;
            var it = visible[e.RowIndex];
            Rectangle b = e.CellBounds;
            var g = e.Graphics;
            var clip = g.Save();
            g.SetClip(b, CombineMode.Intersect);
            e.PaintBackground(e.ClipBounds, true);
            var r = new Rectangle(b.X + Ui.P(14), b.Y, b.Width - Ui.P(20), b.Height);
            string text = Convert.ToString(e.Value);
            if (e.ColumnIndex == 0)
            {
                var badge = new Rectangle(r.X, b.Y + Ui.P(13), Ui.P(61), Ui.P(28));
                Ui.Round(g, badge, 8, Ui.Lilac, Ui.Lilac);
                Ui.Text(g, text, Ui.F(13, true), Ui.Purple, badge, true);
            }
            else if (e.ColumnIndex == 1 || e.ColumnIndex == 2)
            {
                string secondary = Json.Text(it, "location");
                if (e.ColumnIndex == 2)
                    secondary = String.Join(" – ", new[] { Json.Text(it, "start"), Json.Text(it, "end") }.Where(x => x != ""));
                if (secondary != "")
                {
                    r.Height = Ui.P(30); r.Y += Ui.P(3);
                    Ui.Text(g, secondary, Ui.F(12), Ui.Muted, new Rectangle(r.X, b.Y + Ui.P(30), r.Width, Ui.P(22)));
                }
                Ui.Text(g, text, Ui.F(15, e.ColumnIndex == 1), Ui.Ink, r);
            }
            else if (e.ColumnIndex == 3)
            {
                string status = Json.Text(it, "status");
                Color tone = status == "done" ? Ui.Green : (status == "doing" ? Ui.Purple : Ui.Muted);
                Ui.Text(g, "●  " + text, Ui.F(13), tone, r);
            }
            else
            {
                int percent;
                if (Int32.TryParse(text, out percent))
                {
                    var line = new Rectangle(r.X, b.Y + Ui.P(24), Ui.P(64), Ui.P(7));
                    Ui.Round(g, line, 2, Ui.Line, Ui.Line);
                    line.Width = Ui.P((int)Math.Round(64 * percent / 100.0));
                    if (line.Width > 0) { using (var brush = new SolidBrush(Ui.Purple)) g.FillRectangle(brush, line); }
                    r.X += Ui.P(72); r.Width -= Ui.P(72);
                    text += "%";
                }
                Ui.Text(g, text == "" ? "—" : text, Ui.F(13), Ui.Muted, r);
            }
            g.Restore(clip);
            e.Handled = true;
        }

        internal static string ClientConfig()
        {
            string path = System.Reflection.Assembly.GetExecutingAssembly().Location;
            var command = Json.Obj("command", path, "args", new[] { "--mcp" });
            return Json.Encode(Json.Obj("mcpServers", Json.Obj("care-planner", command)));
        }
        void CopyConfig(object sender, EventArgs e)
        {
            try
            {
                Clipboard.SetText(ClientConfig());
                MessageBox.Show(this, "已复制 JSON 配置，只含程序路径和 --mcp 参数。\n请仅添加到信任的本地 AI 客户端，并开启写操作确认。",
                    "MCP 配置", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            catch (Exception) { MessageBox.Show(this, "剪贴板正忙，请稍后重试。", "MCP 配置"); }
        }
        void ReturnToPair(string reason, bool error)
        {
            ++session; // Invalidate callbacks before closing any nested modal loop.
            pairingCheck.Stop();
            home.Visible = false;
            service = null;
            board = null;
            inTrash = false;
            if (activeEditor != null) activeEditor.LockSession(reason);
            visible.Clear();
            table.CurrentCell = null;
            table.Rows.Clear();
            ResetFilters();
            search.ClearUndo();
            footer.Text = summary.Text = notice.Text = empty.Text = bin.Text = "";
            key.Clear(); key.ClearUndo();
            Busy(false);
            forget.Visible = Vault.Exists;
            connect.Text = Vault.Exists ? "重试连接" : "验证并配对";
            pairHint.Text = reason;
            pairHint.ForeColor = error ? Ui.Danger : Ui.Muted;
            pair.Visible = true;
            key.Focus();
        }
        bool Active(long generation)
        {
            if (generation != session || service == null || IsDisposed) return false;
            try { service.EnsureCurrent(); return true; }
            catch (Problem ex) { ReturnToPair(ex.Message, true); return false; }
        }
        void RequestFailed(long generation, Problem ex)
        {
            if (generation != session || IsDisposed) return;
            if (Service.IsDenied(ex)) ReturnToPair(ex.Message, true);
            else if (Active(generation)) Tell(ex.Message, true);
        }
        void Forget(object sender, EventArgs e)
        {
            if (busy) return;
            long generation = session;
            try
            {
                var before = service == null ? Vault.Snapshot() : null;
                if (MessageBox.Show(this, "从这台电脑移除加密令牌？云端规划不会被删除。\n要使令牌彻底失效，请在 Care 网页撤销此设备。",
                    "解除本机配对", MessageBoxButtons.OKCancel, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.OK ||
                    generation != session) return;
                if (service == null) Vault.Forget(before);
                else service.Forget();
                ReturnToPair("已解除本机配对。需要时可重新生成专用令牌。", false);
            }
            catch (Problem ex)
            {
                if (Service.IsDenied(ex)) ReturnToPair(ex.Message, true);
                else MessageBox.Show(this, ex.Message, "解除配对");
            }
        }

        async Task Connect(bool saved)
        {
            if (busy || service != null) return;
            long generation = ++session;
            string value = key.Text.Trim();
            saved = saved || (value.Length == 0 && Vault.Exists);
            key.Clear(); key.ClearUndo();
            Busy(true);
            pairHint.Text = "正在验证配对，并读取云端规划…";
            pairHint.ForeColor = Ui.Purple;
            try
            {
                var next = saved ? Service.Paired() : new Service(value);
                var loaded = await Task.Run(() => next.Read());
                if (generation != session || IsDisposed) return;
                if (!saved) next.Store();
                next.EnsureCurrent();
                service = next; board = loaded;
                pairingCheck.Start();
                pair.Visible = false;
                home.Visible = true;
                forget.Visible = true;
                ShowItems(null);
                Tell("已连接。双击条目可查看和编辑详情。", false);
            }
            catch (Problem ex)
            {
                if (generation != session || IsDisposed) return;
                if (Service.IsDenied(ex)) { ReturnToPair(ex.Message, true); return; }
                pairHint.Text = ex.Message;
                pairHint.ForeColor = Ui.Danger;
                if (saved && Vault.Exists) connect.Text = "重试连接";
            }
            finally
            {
                if (generation == session && !IsDisposed)
                {
                    Busy(false);
                    if (pair.Visible) key.Focus();
                }
            }
        }
        void Busy(bool state)
        {
            busy = state;
            connect.Enabled = key.Enabled = forget.Enabled = home.Enabled = !state;
            UseWaitCursor = state;
        }
        void Tell(string text, bool error)
        {
            notice.Text = text;
            notice.ForeColor = error ? Ui.Danger : Ui.Purple;
        }
        void ResetFilters() { kind.SelectedIndex = time.SelectedIndex = 0; search.Clear(); }
        string CurrentId()
        {
            int index = table.CurrentRow == null ? -1 : table.CurrentRow.Index;
            return index < 0 || index >= visible.Count ? null : Json.Text(visible[index], "id");
        }
        void Actions()
        {
            if (edit == null || board == null) return;
            edit.Enabled = discard.Enabled = CurrentId() != null && board.Role == "david";
            edit.Text = inTrash ? "恢复到规划" : "编辑详情";
            discard.Visible = !inTrash && board.Role == "david";
            add.Visible = !inTrash && board.Role == "david";
            bin.Visible = board.CanRecycle;
        }
        void ShowItems(string select)
        {
            if (board == null) return;
            if (!board.CanRecycle) inTrash = false;
            heading.Text = inTrash ? "回收站" : "我的规划";
            bin.Text = inTrash ? "返回全部规划" : "回收站  ·  " + board.Trash.Count;
            var rows = inTrash ? board.Trash : board.Items;
            DateTime now = DateTime.Today;
            string first = "", last = "", today = Planner.Day(now);
            int period = time.SelectedIndex;
            if (period == 1) first = last = today;
            if (period == 2) { first = today; last = Planner.Day(now.AddDays(6)); }
            if (period == 3) { first = Planner.Day(now.AddDays(1 - now.Day)); last = Planner.Day(now.AddDays(1 - now.Day).AddMonths(1).AddDays(-1)); }
            if (period == 4) last = Planner.Day(now.AddDays(-1));
            string type = kind.SelectedIndex < 1 ? "" : Planner.Kinds[kind.SelectedIndex - 1];
            string q = search.Text.Trim();
            visible.Clear();
            visible.AddRange(Planner.Ordered(rows.Where(x => Planner.Matches(x, type, first, last, q) &&
                (period != 4 || Json.Text(x, "status") != "done") && (period != 5 || Json.Text(x, "date") == ""))));
            summary.Text = inTrash ? "在这里恢复误删的规划，不会永久删除。" :
                String.Format("共 {0} 项     /     进行中 {1} 项     /     已完成 {2} 项", rows.Count,
                    rows.Count(x => Json.Text(x, "status") == "doing"), rows.Count(x => Json.Text(x, "status") == "done"));
            table.SuspendLayout();
            table.Rows.Clear();
            var gridRows = new List<DataGridViewRow>();
            foreach (var it in visible)
            {
                var row = new DataGridViewRow { Height = Ui.P(54) };
                string date = Json.Text(it, "date");
                row.CreateCells(table, Planner.KindName(it), Json.Text(it, "title"), date == "" ? "未定日期" : date,
                    Planner.StateName(it), Convert.ToString(Json.Get(it, "progress")));
                gridRows.Add(row);
            }
            if (gridRows.Count > 0) table.Rows.AddRange(gridRows.ToArray());
            if (select != null)
            {
                int index = visible.FindIndex(x => Json.Text(x, "id") == select);
                if (index >= 0) table.CurrentCell = table.Rows[index].Cells[1];
            }
            table.ResumeLayout();
            empty.Text = rows.Count > 0 ? "没有符合条件的规划，换一个筛选条件吧。" :
                (inTrash ? "回收站是空的。" : "还没有规划，点击右上角「新建规划」开始。");
            empty.Visible = visible.Count == 0;
            footer.Text = (board.CanRecycle ? "David" : "Lynn · 只读") + "   ·   当前 " + visible.Count + " 项   ·   云端版本 " + board.Version;
            Actions();
        }
        async Task RefreshBoard()
        {
            long generation = session;
            if (busy || !Active(generation)) return;
            var client = service;
            Busy(true);
            Tell("正在刷新…", false);
            try
            {
                string select = CurrentId();
                var loaded = await Task.Run(() => client.Read());
                if (!Active(generation)) return;
                board = loaded;
                ShowItems(select);
                Tell("已刷新至当前云端版本。", false);
            }
            catch (Problem ex) { RequestFailed(generation, ex); }
            finally { if (generation == session && !IsDisposed) Busy(false); }
        }
        void Edit(bool create)
        {
            long generation = session;
            if (busy || !Active(generation) || !board.CanRecycle || inTrash || (!create && CurrentId() == null)) return;
            using (var dialog = new Editor(service, board, create ? null : CurrentId()))
            {
                activeEditor = dialog;
                bool success;
                try { success = dialog.ShowDialog(this) == DialogResult.OK; }
                finally { activeEditor = null; }
                if (generation != session || IsDisposed) return;
                if (dialog.LockReason != null) { ReturnToPair(dialog.LockReason, true); return; }
                if (!Active(generation) || (dialog.Latest == board && !success)) return;
                board = dialog.Latest;
                if (success) ResetFilters();
                ShowItems(dialog.Id);
                Tell(success ? "已保存至云端。" : "已刷新，未提交草稿。", false);
            }
        }
        async Task RecycleAsync(bool restore)
        {
            long generation = session;
            string id = CurrentId();
            if (busy || id == null || !Active(generation) || inTrash != restore || !board.CanRecycle) return;
            if (!restore && MessageBox.Show(this, "将当前选中的规划移入回收站？\n之后可在回收站中恢复。",
                "移入回收站", MessageBoxButtons.OKCancel, MessageBoxIcon.Question, MessageBoxDefaultButton.Button2) != DialogResult.OK) return;
            if (!Active(generation)) return;
            var client = service;
            var snapshot = board;
            Busy(true);
            try
            {
                var loaded = await Task.Run(() => client.Write(snapshot, restore ? "restore" : "delete", id, null));
                if (!Active(generation)) return;
                board = loaded;
                ShowItems(null);
                Tell(restore ? "已恢复至我的规划。" : "已移入回收站，可以随时恢复。", false);
            }
            catch (Problem ex) { RequestFailed(generation, ex); }
            finally { if (generation == session && !IsDisposed) Busy(false); }
        }
    }
}
