using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Cache;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Map = System.Collections.Generic.Dictionary<string, object>;

[assembly: System.Runtime.Versioning.TargetFramework(".NETFramework,Version=v4.8")]
[assembly: AssemblyTitle("CarePlanner")]
[assembly: AssemblyDescription("Care · 升学规划 Windows 与 MCP 客户端")]
[assembly: AssemblyProduct("CarePlanner")]
[assembly: AssemblyVersion("2.0.0.0")]
[assembly: AssemblyFileVersion("2.0.0.0")]

namespace CarePlanner
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        static extern bool SetProcessDPIAware();
#if !ISOLATED
        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        static extern IntPtr ShellExecute(IntPtr hwnd, string verb, string file, string parameters, string directory, int show);
#endif
        [STAThread]
        static int Main(string[] args)
        {
            ServicePointManager.SecurityProtocol = SecurityProtocolType.SystemDefault;
            if (args.Length == 1 && args[0] == "--mcp") return Mcp.Run();
            if (args.Length != 0) return 2; // Never accept credentials or an alternate origin as arguments.
            SetProcessDPIAware();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new Window());
            return 0;
        }
        internal static void OpenWeb(IWin32Window owner)
        {
#if ISOLATED
            MessageBox.Show(owner, "隔离版不会打开外部网页。", "CarePlanner");
#else
            const string url = "https://dreamdavidmit-glitch.github.io/lynn-words/care.html#scholar";
            if (ShellExecute(owner.Handle, "open", url, null, null, 1).ToInt64() <= 32)
                MessageBox.Show(owner, "请用浏览器访问：\n" + url, "打开完整网页");
#endif
        }
    }

    internal static class Vault
    {
        static readonly byte[] Purpose = Encoding.UTF8.GetBytes("CarePlanner/scholar/device/v1");
#if ISOLATED
        static readonly string Folder = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "isolated-vault");
#else
        static readonly string Folder = Path.Combine(Environment.GetFolderPath(
            Environment.SpecialFolder.LocalApplicationData), "CarePlanner");
#endif
        static readonly string FileName = Path.Combine(Folder, "device.bin");
        internal static bool Exists { get { return File.Exists(FileName); } }
        internal static void Validate(string secret)
        {
            if (String.IsNullOrEmpty(secret) || !Regex.IsMatch(secret, @"\Alwplan_[A-Za-z0-9_-]{43}\z"))
                throw new Problem("请粘贴 Care 生成的完整电脑配对令牌，不含 Bearer 前缀。");
        }
        // The opaque DPAPI blob identifies this local pairing, including re-pairing the same token.
        // A late reply from an older process must never erase or replace a newer pairing.
        internal static byte[] Snapshot()
        {
            try
            {
                using (var file = new FileStream(FileName, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                using (var reader = new BinaryReader(file))
                {
                    if (file.Length > 16384) throw new InvalidDataException();
                    return reader.ReadBytes((int)file.Length);
                }
            }
            catch (FileNotFoundException) { return null; }
            catch (DirectoryNotFoundException) { return null; }
            catch (Exception) { throw new Problem("本机配对暂时无法读取，请检查权限后重新连接。", 401); }
        }
        internal static void Require(byte[] expected)
        {
            var current = Snapshot();
            if (expected == null ? current != null : current == null || !expected.SequenceEqual(current))
                throw new Problem("本机配对已解除或更新，请重新连接。", 401);
        }
        // Serialize compare-and-replace / compare-and-remove across GUI and stdio processes.
        // No file lock is held across network calls, DPAPI prompts or user interaction.
        static FileStream ChangeLock()
        {
            string path = Path.Combine(Folder, "device.lock");
            for (int i = 0; ; ++i)
            {
                try
                {
                    return new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, FileShare.None,
                        1, FileOptions.DeleteOnClose);
                }
                catch (IOException)
                {
                    if (i >= 20) throw;
                    System.Threading.Thread.Sleep(10);
                }
            }
        }
        internal static string Load(byte[] snapshot)
        {
            if (snapshot == null) throw new Problem("尚未配对。请双击 CarePlanner，在本机完成配对。", 401);
            try
            {
                byte[] bytes = ProtectedData.Unprotect(snapshot, Purpose, DataProtectionScope.CurrentUser);
                try
                {
                    var secret = Encoding.UTF8.GetString(bytes);
                    Validate(secret);
                    return secret;
                }
                finally { Array.Clear(bytes, 0, bytes.Length); }
            }
            catch (Exception) { throw new Problem("此 Windows 用户无法读取本机配对，请重新配对。", 401); }
        }
        internal static byte[] Save(string secret, byte[] expected)
        {
            Validate(secret);
            var bytes = Encoding.UTF8.GetBytes(secret);
            var temp = Path.Combine(Folder, Guid.NewGuid().ToString("N") + ".tmp");
            try
            {
                byte[] encrypted = ProtectedData.Protect(bytes, Purpose, DataProtectionScope.CurrentUser);
                Directory.CreateDirectory(Folder);
                using (var file = new FileStream(temp, FileMode.CreateNew, FileAccess.Write, FileShare.None))
                {
                    file.Write(encrypted, 0, encrypted.Length);
                    file.Flush(true);
                }
                using (ChangeLock())
                {
                    Require(expected);
                    if (expected != null) File.Replace(temp, FileName, null);
                    else File.Move(temp, FileName);
                }
                return encrypted;
            }
            catch (Problem) { throw; }
            catch (Exception) { throw new Problem("Windows 未能加密或保存配对信息。请检查当前用户的应用数据目录。"); }
            finally
            {
                Array.Clear(bytes, 0, bytes.Length);
                try { if (File.Exists(temp)) File.Delete(temp); } catch (IOException) { }
            }
        }
        internal static void Forget(byte[] expected)
        {
            if (expected == null || !Exists) return;
            try
            {
                using (ChangeLock())
                {
                    Require(expected);
                    File.Delete(FileName);
                }
            }
            catch (Problem) { throw; }
            catch (Exception) { throw new Problem("本机配对信息还未移除，请检查文件权限。"); }
        }
    }

    internal sealed class Service
    {
#if ISOLATED
        const string Origin = "http://127.0.0.1:51278";
#else
        const string Origin = "https://lynn-words-sync.lynn-words-work.workers.dev";
#endif
        const int Limit = 4 * 1024 * 1024;
        readonly string secret;
        byte[] pairing;
        bool provisioned;
        volatile bool rejected;
        internal Service(string token) : this(token, Vault.Snapshot(), false) { }
        Service(string token, byte[] snapshot, bool paired)
        {
            Vault.Validate(token);
            secret = token; pairing = snapshot; provisioned = paired;
        }
        internal static Service Paired()
        {
            var snapshot = Vault.Snapshot();
            return new Service(Vault.Load(snapshot), snapshot, true);
        }
        internal void Store()
        {
            pairing = Vault.Save(secret, pairing);
            provisioned = true;
        }
        internal void EnsureCurrent()
        {
            if (!provisioned || rejected) throw new Problem("配对失效，请从 Care 重新配对。", 401);
            Vault.Require(pairing);
        }
        internal void Forget() { Vault.Forget(pairing); }
        internal static bool IsDenied(Problem ex) { return ex.Code == 401 || ex.Code == 403; }

        internal Board Read()
        {
            if (provisioned) EnsureCurrent();
            return Exchange(Feed.Plans, null, ParseBoard);
        }
        internal Board Write(Board board, string action, string id, Map patch)
        {
            var change = board.Change(action, id, patch);
            EnsureCurrent();
            var payload = Json.Obj("baseVersion", board.Version, "opId", Guid.NewGuid().ToString("D"),
                "changes", new[] { change });
            var result = Exchange(Feed.Plans, Json.Encode(payload), ParseBoard);
            bool removed = action == "delete";
            if (result.Role != board.Role || result.Version <= board.Version ||
                (result.Find(id, false) == null) != removed ||
                (result.CanRecycle && (result.Find(id, true) != null) != removed))
                throw new Problem("云端回执不一致，请先刷新核实，不要重复提交。");
            return result;
        }

        enum Feed { Plans, Advice }
        Board ParseBoard(string text)
        {
            var board = Board.Parse(text);
            if (Json.Encode(board.Items).Contains(secret) || Json.Encode(board.Trash).Contains(secret))
                throw new Problem("服务响应含配对信息，已停止显示。");
            return board;
        }
        internal Map Inbox()
        {
            EnsureCurrent();
            return Exchange(Feed.Advice, null, text => Suggestions.Parse(text, null));
        }
        internal Map Suggest(Map request)
        {
            Suggestions.CheckRequest(request);
            EnsureCurrent();
            string id = Json.Text(request, "id");
            return Exchange(Feed.Advice, Json.Encode(request), text => Suggestions.Parse(text, id));
        }

        Problem Status(int status, Feed feed, bool posting)
        {
            if (status == 409 && feed == Feed.Advice)
                return new Problem("建议 ID 与已有内容冲突。请用 scholar_inbox 核对；仅全新建议使用新 ID。", status);
            if (status == 409) return Problem.Conflict();
            if (status == 401 || status == 403)
            {
                // Never remove an existing key when a candidate pasted in the pairing form fails.
                rejected = true;
                if (provisioned)
                {
                    try { Forget(); }
                    catch (Problem ex) { return new Problem("配对失效。"+ ex.Message, status); }
                }
                return new Problem("配对失效或权限不足，请从 Care 重新配对。", status);
            }
            if (status >= 300 && status < 400) return new Problem("服务返回了重定向，已阻止跳转。", status);
            if (status == 429 && feed == Feed.Advice && posting)
                return new Problem("建议箱可能已满或请求过于频繁。请先在 Care 问答板处理待决定或暂存的建议，或稍后用原 ID 和原内容重试。", status);
            if (status == 429) return new Problem("请求过于频繁，请稍后刷新核实。", status);
            if (feed == Feed.Advice && (status == 400 || status == 413 || status == 422))
                return new Problem("建议未被接受。请核对建议字段、时间及 schoolId 是否与目录完全一致。", status);
            if (status == 400 || status == 413 || status == 422)
                return new Problem("服务未接受这次修改，请检查字段、长度和条目数量。", status);
            if (feed == Feed.Advice)
                return new Problem("建议服务暂不可用（HTTP " + status + "）。请先用 scholar_inbox 核对，不要重复发送。", status);
            return new Problem("服务暂时不可用（HTTP " + status + "），请先刷新核实。", status);
        }
        T Exchange<T>(Feed feed, string body, Func<string, T> parse)
        {
            // No user-supplied URLs, device-management endpoints, cookies, auth challenges or redirects.
            try
            {
                if (body != null && body.Contains(secret)) throw new Problem("规划中包含配对信息，已阻止提交。");
                string path = feed == Feed.Advice
                    ? (body == null ? "/scholar/inbox" : "/scholar/suggest")
                    : (body == null ? "/scholar/board" : "/scholar/changes");
                var req = (HttpWebRequest)WebRequest.Create(Origin + path);
                req.Method = body == null ? "GET" : "POST";
                req.Timeout = 12000;
                req.ReadWriteTimeout = 12000;
                req.AllowAutoRedirect = false;
                req.UseDefaultCredentials = false;
                req.Proxy = null;
                req.KeepAlive = false;
                req.CachePolicy = new RequestCachePolicy(RequestCacheLevel.NoCacheNoStore);
                req.Accept = "application/json";
                req.Headers[HttpRequestHeader.Authorization] = "Bearer " + secret;
                if (body != null)
                {
                    byte[] buf = Encoding.UTF8.GetBytes(body);
                    req.ContentType = "application/json; charset=utf-8";
                    req.ContentLength = buf.Length;
                    using (var send = req.GetRequestStream()) send.Write(buf, 0, buf.Length);
                }
                using (var response = (HttpWebResponse)req.GetResponse())
                {
                    if ((int)response.StatusCode != 200) throw Status((int)response.StatusCode, feed, body != null);
                    if (response.ContentLength > Limit) throw new Problem("规划列表过大，请打开完整版查看。");
                    using (var receive = response.GetResponseStream())
                    using (var result = new MemoryStream())
                    {
                        var chunk = new byte[8192];
                        int count;
                        while ((count = receive.Read(chunk, 0, chunk.Length)) != 0)
                        {
                            if (result.Length + count > Limit) throw new Problem("规划列表过大，请打开完整版查看。");
                            result.Write(chunk, 0, count);
                        }
                        string text = new UTF8Encoding(false, true).GetString(result.ToArray());
                        var parsed = parse(text);
                        if (provisioned) EnsureCurrent(); // Discard an old success after unpair or re-pair.
                        return parsed;
                    }
                }
            }
            catch (Problem) { throw; }
            catch (WebException ex)
            {
                using (var response = ex.Response as HttpWebResponse)
                {
                    if (response != null) throw Status((int)response.StatusCode, feed, body != null);
                }
                if (feed == Feed.Advice)
                    throw new Problem("未收到建议服务确认。请先用 scholar_inbox 核对，重试须使用原 ID 和原内容。");
                throw new Problem("未收到服务确认。请检查网络，刷新核实后再操作。");
            }
            catch (Exception) { throw new Problem("未能验证服务响应，请刷新核实后再操作。"); }
        }
    }
}
