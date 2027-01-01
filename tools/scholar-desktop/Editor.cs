using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Map = System.Collections.Generic.Dictionary<string, object>;

namespace CarePlanner
{
    internal sealed class Editor : Form
    {
        readonly Service service;
        readonly bool create;
        readonly Dictionary<string, TextBox> fields = new Dictionary<string, TextBox>();
        readonly Dictionary<string, string> labels = new Dictionary<string, string>();
        readonly ComboBox category, state;
        readonly Label message;
        readonly Button save, cancel;
        readonly TabControl tabs;
        readonly Panel content;
        bool pending, review;
        Form comparison;
        internal string LockReason { get; private set; }
        bool Locked { get { return LockReason != null || IsDisposed; } }
        Map original;
        internal Board Latest { get; private set; }
        internal string Id { get; private set; }

        internal Editor(Service client, Board board, string id)
        {
            service = client;
            Latest = board;
            create = id == null;
            Id = id ?? Guid.NewGuid().ToString("D");
            Text = create ? "新建规划" : "编辑规划";
            ShowInTaskbar = false;
            ShowIcon = false;
            StartPosition = FormStartPosition.CenterParent;
            FormBorderStyle = FormBorderStyle.FixedDialog;
            MaximizeBox = MinimizeBox = false;
            AutoScaleMode = AutoScaleMode.None;
            Font = Ui.F(14);
            BackColor = Ui.Paper;
            ForeColor = Ui.Ink;
            ClientSize = new Size(Ui.P(744), Ui.P(626));
            content = Ui.Place(this, new Panel(), 24, 8, 696, 500);
            Ui.Label(content, Text, 0, 0, 410, 46, 24, Ui.Ink, true);
            Ui.Label(content, "带 * 的项目必填", 550, 6, 143, 35, 14, Ui.Muted);
            Input(content, "title", "标题 *", 2, 53, 447);
            labels["kind"] = "类别";
            Ui.Label(content, "类别 *", 470, 53, 220, 22, 13, Ui.Muted, true);
            category = Ui.Select(content, "类别", Planner.Names, 470, 80, 218);
            tabs = Ui.Place(content, new TabControl { Font = Ui.F(14, true), Padding = new Point(Ui.P(17), Ui.P(7)) },
                0, 130, 694, 367);
            tabs.DrawMode = TabDrawMode.OwnerDrawFixed;
            tabs.DrawItem += delegate(object sender, DrawItemEventArgs e)
            {
                bool active = tabs.SelectedIndex == e.Index;
                using (var bg = new SolidBrush(active ? Ui.Lilac : Ui.Paper))
                    e.Graphics.FillRectangle(bg, e.Bounds);
                Ui.Text(e.Graphics, tabs.TabPages[e.Index].Text, Ui.F(14, active),
                    active ? Ui.Purple : Ui.Muted, e.Bounds, true);
            };
            var common = Page("日程与进度");
            labels["status"] = "状态";
            Ui.Label(common, "状态", 16, 10, 160, 22, 13, Ui.Muted, true);
            state = Ui.Select(common, "状态", new[] { "未设置" }.Concat(Planner.StateNames).ToArray(), 16, 37, 151);
            Input(common, "progress", "进度  0–100", 191, 10, 139);
            Input(common, "location", "地点 / 教室", 351, 10, 313);
            Input(common, "date", "日期  YYYY-MM-DD", 16, 81, 272);
            Input(common, "start", "开始  HH:mm", 309, 81, 160);
            Input(common, "end", "结束  HH:mm", 490, 81, 174);
            Input(common, "notes", "备注", 16, 154, 648, 120);
            var result = Page("成绩与成果");
            Input(result, "score", "当前成绩", 16, 14, 311);
            Input(result, "target", "目标成绩", 349, 14, 315);
            Input(result, "result", "成果记录", 16, 94, 648, 177);
            var school = Page("院校与专业");
            Input(school, "schoolId", "院校标识", 16, 12, 315);
            Input(school, "country", "国家 / 地区", 352, 12, 312);
            Input(school, "major", "申请专业", 16, 86, 648);
            Input(school, "qsSlug", "QS 标识", 16, 160, 315);
            Input(school, "csrName", "CSRankings 院校名", 352, 160, 312);
            Input(school, "url", "院校网址  https://", 16, 234, 648);
            var ranking = Page("名次记录");
            Ui.Label(ranking, "专业名次", 16, 8, 550, 28, 16, Ui.Ink, true);
            Input(ranking, "majorRank", "名次 / 并列 / 区间", 16, 40, 315);
            Input(ranking, "majorYear", "对应年份  YYYY", 352, 40, 312);
            Ui.Label(ranking, "与申请专业关联。修改专业时请重新核对名次和年份。", 16, 101, 648, 30, 13, Ui.Muted);
            Ui.Label(ranking, "CSRankings", 16, 151, 550, 30, 16, Ui.Ink, true);
            Input(ranking, "csRank", "名次  1–99999", 16, 186, 315);
            Input(ranking, "csPeriod", "统计区间  YYYY-YYYY", 352, 186, 312);
            Ui.Label(ranking, "仅记录你在原站核对的结果。名次与统计区间需同时填写或留空。", 16, 248, 648, 40, 13, Ui.Muted);

            message = Ui.Label(this, "", 25, 511, 694, 46, 14, Ui.Muted);
            cancel = Ui.Button(this, "取消", 434, 566, 110, 41, delegate { Close(); });
            CancelButton = cancel;
            save = Ui.Button(this, "保存到云端", 556, 566, 162, 41, async delegate { await Submit(); }, true);
            category.SelectedIndexChanged += delegate { Hint(); };
            Shown += delegate { fields["title"].Focus(); };
            FormClosing += delegate(object sender, FormClosingEventArgs e)
            {
                if (!Locked && pending && e.CloseReason == CloseReason.UserClosing) e.Cancel = true;
            };
            original = create ? new Map() : board.Find(Id, false);
            Fill(original);
            Hint();
        }

        TabPage Page(string title)
        {
            var page = new TabPage(title) { BackColor = Color.White };
            tabs.TabPages.Add(page);
            return page;
        }
        void Input(Control page, string name, string label, int x, int y, int w, int h = 30)
        {
            labels[name] = label;
            Ui.Label(page, label, x, y, w, 22, 13, Ui.Muted, true);
            int limit = name == "progress" ? 3 : Planner.Limits[name];
            fields[name] = Ui.Place(page, new TextBox { AccessibleName = label, Name = name, BorderStyle = BorderStyle.FixedSingle,
                Font = Ui.F(16), ForeColor = Ui.Ink, BackColor = Color.White, MaxLength = limit * 2,
                Multiline = h > 30, AcceptsReturn = h > 30, ScrollBars = h > 30 ? ScrollBars.Vertical : ScrollBars.None },
                x, y + 27, w, h);
        }
        void Hint()
        {
            message.ForeColor = Ui.Muted;
            message.Text = Planner.Kinds[category.SelectedIndex] == "course" ?
                "课程请填写日期与起止时间，开始必须早于结束。" : "只保存填写的内容。请勿记录密码、配对令牌或私人链接。";
        }
        void Fill(Map data)
        {
            foreach (var field in fields)
            {
                string value = Convert.ToString(Json.Get(data, field.Key), CultureInfo.InvariantCulture);
                if (field.Value.Multiline) value = value.Replace("\r\n", "\n").Replace("\n", "\r\n");
                field.Value.Text = value;
            }
            int kind = Array.IndexOf(Planner.Kinds, Json.Text(data, "kind"));
            category.SelectedIndex = Math.Max(0, kind);
            state.SelectedIndex = Array.IndexOf(Planner.States, Json.Text(data, "status")) + 1;
        }
        static string Normal(object value)
        {
            return Convert.ToString(value, CultureInfo.InvariantCulture).Replace("\r\n", "\n");
        }
        Map Draft()
        {
            var result = new Map();
            foreach (var field in fields)
            {
                string name = field.Key;
                string text = Normal(field.Value.Text);
                if (Normal(Json.Get(original, name)) == text) continue;
                if (name != "notes" && name != "result") text = text.Trim();
                if (name == "progress" && text.Length > 0)
                {
                    int percent;
                    if (!Int32.TryParse(text, NumberStyles.None, CultureInfo.InvariantCulture, out percent) || percent > 100)
                        throw new Problem("进度应为 0–100 的整数。");
                    result[name] = percent;
                }
                else result[name] = text;
            }
            string kind = Planner.Kinds[category.SelectedIndex];
            if (Json.Text(original, "kind") != kind) result["kind"] = kind;
            string status = state.SelectedIndex == 0 ? "" : Planner.States[state.SelectedIndex - 1];
            if (Json.Text(original, "status") != status) result["status"] = status;
            if (result.ContainsKey("major") && Json.Text(original, "majorRank") != "")
            {
                if (!result.ContainsKey("majorRank") && !result.ContainsKey("majorYear"))
                {
                    var answer = MessageBox.Show(this,
                        "专业已变更。旧专业的名次和年份仍适用吗？\n\n是：已核对，沿用两项。\n否：同时清空。\n取消：回到「名次记录」修改。",
                        "核对专业名次", MessageBoxButtons.YesNoCancel, MessageBoxIcon.Question, MessageBoxDefaultButton.Button3);
                    if (Locked) return null;
                    if (answer == DialogResult.Cancel) { tabs.SelectedIndex = 3; return null; }
                    if (answer == DialogResult.No) { fields["majorRank"].Clear(); fields["majorYear"].Clear(); }
                }
                result["majorRank"] = fields["majorRank"].Text.Trim();
                result["majorYear"] = fields["majorYear"].Text.Trim();
            }
            if (result.Count == 0 && !review) throw new Problem("还没有需要保存的改动。");
            return result;
        }

        internal void LockSession(string reason)
        {
            if (Locked) return;
            LockReason = reason;
            content.Visible = false;
            if (comparison != null)
            {
                comparison.DialogResult = DialogResult.Cancel;
                comparison.Hide();
            }
            foreach (var input in fields.Values)
            {
                input.Clear();
                input.ClearUndo();
            }
            original = null;
            Latest = null;
            Id = null;
            DialogResult = DialogResult.Abort;
            Hide();
        }

        async Task Submit()
        {
            if (pending || Locked) return;
            pending = true;
            save.Enabled = cancel.Enabled = content.Enabled = false;
            bool sent = false;
            try
            {
                service.EnsureCurrent();
                var changes = Draft();
                if (Locked || changes == null) return;
                if (review)
                {
                    message.Text = "正在读取云端版本，尚未提交…";
                    var next = await Task.Run(() => service.Read());
                    if (Locked) return;
                    service.EnsureCurrent();
                    var other = next.Find(Id, false);
                    if (!next.CanRecycle || (create && (other != null || next.Find(Id, true) != null)) || (!create && other == null))
                        throw new Problem("条目已在云端新增、删除或权限已改变。请保留所需文字，关闭编辑后刷新列表。");
                    if (!Compare(other ?? new Map(), changes, next.Version) || Locked) return;
                    service.EnsureCurrent();
                    var merged = new Map(other ?? new Map());
                    foreach (var p in changes) merged[p.Key] = p.Value;
                    Latest = next;
                    original = other ?? new Map();
                    Fill(merged);
                    review = false;
                    message.ForeColor = Ui.Purple;
                    message.Text = "已合并到新草稿。请核对后再点击保存，尚未写入云端。";
                    return;
                }
                string action = create ? "create" : "update";
                Latest.Change(action, Id, changes); // Reject invalid data locally, before any network request.
                message.Text = "正在保存…";
                message.ForeColor = Ui.Purple;
                sent = true;
                var before = Latest;
                string id = Id;
                var saved = await Task.Run(() => service.Write(before, action, id, changes));
                if (Locked) return;
                service.EnsureCurrent();
                Latest = saved;
                DialogResult = DialogResult.OK;
            }
            catch (Problem ex)
            {
                if (Locked) return;
                if (Service.IsDenied(ex)) { LockSession(ex.Message); return; }
                if (sent && (ex.Code == 409 || ex.Code == 0 || ex.Code >= 500)) review = true;
                message.ForeColor = Ui.Danger; message.Text = ex.Message;
            }
            finally
            {
                pending = false;
                if (!Locked)
                {
                    save.Text = review ? "刷新并对比" : "保存到云端";
                    save.Enabled = cancel.Enabled = content.Enabled = true;
                }
            }
        }

        bool Compare(Map current, Map changes, long version)
        {
            var report = new StringBuilder();
            report.AppendLine("原版本 " + Latest.Version + "   →   云端版本 " + version);
            foreach (string name in Planner.Fields)
            {
                string old = Normal(Json.Get(original, name)), cloud = Normal(Json.Get(current, name));
                if (old == cloud && !changes.ContainsKey(name)) continue;
                report.AppendLine("\r\n" + labels[name] + (changes.ContainsKey(name) && old != cloud ? "    ·    两处都有变化" : ""));
                report.AppendLine("原来：" + old);
                report.AppendLine("云端：" + cloud);
                report.AppendLine("合并后：" + (changes.ContainsKey(name) ? Normal(changes[name]) : cloud));
            }
            using (var form = new Form { Text = "比较后重新编辑", StartPosition = FormStartPosition.CenterParent,
                BackColor = Ui.Paper, Font = Ui.F(14), ShowIcon = false, MinimizeBox = false, MaximizeBox = false,
                FormBorderStyle = FormBorderStyle.FixedDialog, ClientSize = new Size(Ui.P(630), Ui.P(460)) })
            {
                Ui.Label(form, "仅把你改过的字段带入新草稿。此操作不会提交。", 20, 10, 588, 37, 15, Ui.Ink, true);
                Ui.Place(form, new TextBox { ReadOnly = true, Multiline = true, TabStop = false, ScrollBars = ScrollBars.Vertical,
                    Text = report.ToString(), BackColor = Color.White }, 20, 55, 590, 331);
                Ui.Button(form, "返回原草稿", 306, 401, 131, 40, delegate { form.Close(); });
                Ui.Button(form, "按此继续编辑", 451, 401, 159, 40, delegate { form.DialogResult = DialogResult.OK; }, true);
                comparison = form;
                try { return form.ShowDialog(this) == DialogResult.OK; }
                finally { comparison = null; }
            }
        }
    }
}
