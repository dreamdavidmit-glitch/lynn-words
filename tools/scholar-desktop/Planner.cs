using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using Map = System.Collections.Generic.Dictionary<string, object>;

namespace CarePlanner
{
    // Only messages constructed here or by the transport may cross the UI / MCP boundary.
    internal sealed class Problem : Exception
    {
        internal readonly int Code;
        internal Problem(string message, int code = 0) : base(message) { Code = code; }
        internal static Problem Conflict()
        {
            return new Problem("云端已有更新。请刷新、比较两个版本，再决定是否重新提交。", 409);
        }
    }

    internal static class Json
    {
        internal const long MaxInt = 9007199254740991L;
        static JavaScriptSerializer Serializer()
        {
            return new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024, RecursionLimit = 32 };
        }
        internal static string Encode(object value) { return Serializer().Serialize(value); }
        internal static object Decode(string value) { return Serializer().DeserializeObject(value); }
        internal static Map Obj(params object[] pairs)
        {
            var obj = new Map(StringComparer.Ordinal);
            for (int i = 0; i < pairs.Length; i += 2) obj.Add((string)pairs[i], pairs[i + 1]);
            return obj;
        }
        internal static object Get(Map obj, string key)
        {
            object value;
            return obj != null && obj.TryGetValue(key, out value) ? value : null;
        }
        internal static string Text(Map obj, string key)
        {
            return Get(obj, key) as string ?? "";
        }
        internal static long Number(object value, long max, string field)
        {
            if (value is int || value is long)
            {
                long n = Convert.ToInt64(value);
                if (n >= 0 && n <= max) return n;
            }
            throw new Problem(field + " 必须是 0 到 " + max + " 的整数。");
        }
        internal static void Keys(Map obj, params string[] names)
        {
            if (obj == null || obj.Keys.Any(k => !names.Contains(k)))
                throw new Problem("请按工具说明填写字段，不接受额外参数。");
        }
    }

    internal static class Planner
    {
        internal static readonly string[] Kinds = { "task", "project", "competition", "enrichment", "exam", "university", "course" };
        internal static readonly string[] Names = { "任务", "项目", "竞赛", "拓展", "考试", "院校", "课程" };
        internal static readonly string[] States = { "todo", "doing", "done" };
        internal static readonly string[] StateNames = { "待开始", "进行中", "已完成" };
        internal static readonly Dictionary<string, int> Limits = new Dictionary<string, int> {
            {"title",160}, {"date",10}, {"start",5}, {"end",5}, {"location",160}, {"notes",4000},
            {"score",60}, {"target",60}, {"result",400}, {"schoolId",260}, {"qsSlug",260},
            {"csrName",260}, {"major",160}, {"country",100}, {"url",600}, {"csRank",5}, {"csPeriod",9},
            {"majorRank",11}, {"majorYear",4}
        };
        internal static readonly string[] Fields = Limits.Keys.Concat(new[] { "kind", "status", "progress" }).ToArray();

        internal static string Day(DateTime day) { return day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture); }
        internal static string KindName(Map item) { return Names[Array.IndexOf(Kinds, Json.Text(item, "kind"))]; }
        internal static string StateName(Map item)
        {
            int i = Array.IndexOf(States, Json.Text(item, "status"));
            return i < 0 ? "未设置" : StateNames[i];
        }
        internal static string CheckId(string id)
        {
            Guid parsed;
            if (!Guid.TryParseExact(id, "D", out parsed) || id != parsed.ToString("D") ||
                id[14] < '1' || id[14] > '8' || "89ab".IndexOf(id[19]) < 0)
                throw new Problem("请使用列表中的完整小写 UUID。");
            return id;
        }
        internal static void CheckDay(string day)
        {
            DateTime date;
            if (day.Length > 0 && !DateTime.TryParseExact(day, "yyyy-MM-dd", CultureInfo.InvariantCulture,
                    DateTimeStyles.None, out date)) throw new Problem("日期请按 YYYY-MM-DD 填写有效年月日。");
        }
        internal static void CheckTime(string time)
        {
            DateTime value;
            if (time.Length > 0 && !DateTime.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture,
                    DateTimeStyles.None, out value)) throw new Problem("时间请用 24 小时制 HH:mm，例如 08:30。");
        }
        internal static bool ValidText(string value, int limit)
        {
            if (value == null || value.Length > 2 * limit) return false;
            int points = 0;
            for (int i = 0; i < value.Length; ++i)
            {
                if (++points > limit) return false;
                char c = value[i];
                if (Char.IsSurrogatePair(value, i)) { ++i; continue; }
                if (Char.IsSurrogate(c) || c == 127 || (c < 32 && c != '\n' && c != '\r' && c != '\t')) return false;
            }
            return true;
        }
        internal static bool Sensitive(string value)
        {
            return Regex.IsMatch(value, @"lwplan_|eyJ[\w-]{12,}\.[\w-]{32,}|\bBearer\s+\S+|[?&#](?:access_token|refresh_token|token|auth|key|api[_-]?key|password|secret|sig|signature|x-amz-signature)=",
                RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
        }
        static void CheckUrl(string url)
        {
            if (url.Length == 0) return;
            Uri parsed;
            if (!Uri.TryCreate(url, UriKind.Absolute, out parsed) || parsed.Scheme != Uri.UriSchemeHttps ||
                !Regex.IsMatch(url, @"\Ahttps://[^/\s]", RegexOptions.IgnoreCase) || Regex.IsMatch(url, @"[\s\\]|%(?![0-9a-fA-F]{2})") ||
                parsed.Host.Length == 0 || parsed.UserInfo.Length > 0 || Sensitive(Uri.UnescapeDataString(url)))
                throw new Problem("院校链接须为完整的 HTTPS 网址，且不得包含登录凭据。");
        }
        internal static Map Merge(Map previous, Map patch, string id, bool readingStored = false)
        {
            CheckId(id);
            if (patch == null || patch.Count == 0) throw new Problem("至少填写一个要保存的字段。");
            Json.Keys(patch, Fields);
            var item = previous == null ? Json.Obj("id", id) : new Map(previous);
            foreach (var p in patch) item[p.Key] = p.Value;
            if (Json.Text(item, "id") != id) throw new Problem("条目 ID 不一致。");
            if (!Kinds.Contains(Json.Text(item, "kind"))) throw new Problem("请选择有效类别。");
            if (String.IsNullOrWhiteSpace(Json.Text(item, "title"))) throw new Problem("请填写标题。");
            foreach (var pair in Limits)
            {
                if (!item.ContainsKey(pair.Key)) continue;
                string value = item[pair.Key] as string;
                if (!ValidText(value, pair.Value))
                    throw new Problem(pair.Key + " 必须是长度不超过 " + pair.Value + " 的文本。");
                if (Sensitive(value))
                    throw new Problem("文本含控制符或授权凭据，请移除后重试。");
            }
            if (item.ContainsKey("status") && (!(item["status"] is string) ||
                (Json.Text(item, "status") != "" && !States.Contains(Json.Text(item, "status")))))
                throw new Problem("状态应为 todo、doing 或 done。");
            if (item.ContainsKey("progress") && (item["progress"] as string) != "")
                Json.Number(item["progress"], 100, "进度");
            string rank = Json.Text(item, "csRank"), period = Json.Text(item, "csPeriod");
            if ((rank != "" || period != "") && (!Regex.IsMatch(rank, @"\A[1-9][0-9]{0,4}\z") ||
                !Regex.IsMatch(period, @"\A[0-9]{4}[-–][0-9]{4}\z")))
                throw new Problem("CS 名次和年份区间请成对填写（1–99999、YYYY-YYYY），或同时留空。");
            if (previous != null && Json.Text(previous, "major") != Json.Text(item, "major") &&
                Json.Text(previous, "majorRank") != "" && (!patch.ContainsKey("majorRank") || !patch.ContainsKey("majorYear")))
                throw new Problem("更改专业时请明确核对并提交 majorRank 与 majorYear，或同时设为空字符串。");
            string majorRank = Json.Text(item, "majorRank"), year = Json.Text(item, "majorYear");
            if (majorRank != "" || year != "")
            {
                var band = Regex.Match(majorRank, @"\A([1-9][0-9]{0,4})-([1-9][0-9]{0,4})\z");
                bool valid = Regex.IsMatch(majorRank, @"\A(?:=?[1-9][0-9]{0,4}|[1-9][0-9]{0,4}\+)\z") ||
                    (band.Success && Int32.Parse(band.Groups[1].Value) < Int32.Parse(band.Groups[2].Value));
                if (String.IsNullOrWhiteSpace(Json.Text(item, "major")) || !valid || !Regex.IsMatch(year, @"\A[0-9]{4}\z"))
                    throw new Problem("请同时填写专业、名次（如 12、=12、51-100、1501+）和四位年份，或清空名次与年份。");
            }
            string day = Json.Text(item, "date"), start = Json.Text(item, "start"), end = Json.Text(item, "end");
            CheckDay(day); CheckTime(start); CheckTime(end); CheckUrl(Json.Text(item, "url"));
            if (Json.Text(item, "kind") == "course" &&
                (day == "" || start == "" || end == "" || String.CompareOrdinal(start, end) >= 0))
                throw new Problem("课程需要日期、开始和结束时间，结束须晚于开始。");
            // Validate the merged draft, not a sparse patch. Keep legacy non-course
            // rows readable so an incomplete time can be repaired in the editor.
            if (!readingStored)
            {
                if (start != "" && day == "")
                    throw new Problem("填写开始时间时，请同时选择日期。");
                if (end != "" && (start == "" || String.CompareOrdinal(start, end) >= 0))
                    throw new Problem("结束时间须晚于同一天的开始时间。");
            }
            return item;
        }
        internal static bool Matches(Map item, string kind, string from, string to, string query)
        {
            string date = Json.Text(item, "date");
            if (kind != "" && kind != Json.Text(item, "kind")) return false;
            if (from != "" && String.CompareOrdinal(date, from) < 0) return false;
            if (to != "" && (date == "" || String.CompareOrdinal(date, to) > 0)) return false;
            return query == "" || Fields.Any(k => Json.Text(item, k).IndexOf(query, StringComparison.OrdinalIgnoreCase) >= 0);
        }
        internal static IEnumerable<Map> Ordered(IEnumerable<Map> items)
        {
            return items.OrderBy(x => Json.Text(x, "date") == "").ThenBy(x => Json.Text(x, "date"), StringComparer.Ordinal)
                .ThenBy(x => Json.Text(x, "start"), StringComparer.Ordinal).ThenBy(x => Json.Text(x, "title"));
        }
    }

    internal sealed class Board
    {
        internal string Role;
        internal long Version, UpdatedAt;
        internal List<Map> Items, Trash;
        internal bool CanRecycle { get { return Role == "david"; } }

        // Only the V1 projection leaves this boundary. No raw responses, device data or opaque metadata.
        static List<Map> ReadItems(object raw, HashSet<string> seen, bool trash)
        {
            var rows = raw as object[];
            if (rows == null) throw new Problem("服务器未返回规划列表。");
            var list = new List<Map>();
            foreach (object row in rows)
            {
                Map src = row as Map;
                if (trash && Json.Get(src, "item") is Map) src = (Map)src["item"];
                var id = Planner.CheckId(Json.Text(src, "id"));
                if (!seen.Add(id)) throw new Problem("列表中出现重复 ID，已停止写入。");
                var data = new Map();
                foreach (string key in Planner.Fields) if (src.ContainsKey(key)) data[key] = src[key];
                list.Add(Planner.Merge(null, data, id, readingStored: true));
            }
            return list;
        }
        internal static Board Parse(string body)
        {
            try
            {
                var obj = Json.Decode(body) as Map;
                var result = new Board { Role = Json.Text(obj, "role") };
                if (result.Role != "david" && result.Role != "lynn") throw new FormatException();
                result.Version = Json.Number(Json.Get(obj, "version"), Json.MaxInt, "version");
                result.UpdatedAt = Json.Number(Json.Get(obj, "updatedAt"), Json.MaxInt, "updatedAt");
                var seen = new HashSet<string>();
                result.Items = ReadItems(Json.Get(obj, "items"), seen, false);
                result.Trash = result.CanRecycle ? ReadItems(Json.Get(obj, "trash"), seen, true) : new List<Map>();
                return result;
            }
            catch (Exception) { throw new Problem("云端规划格式不符合 V1，已停止操作。请刷新或打开网页版查看。"); }
        }
        internal Map Find(string id, bool trash)
        {
            return (trash ? Trash : Items).FirstOrDefault(x => Json.Text(x, "id") == id);
        }
        internal Map Change(string action, string id, Map fields)
        {
            Planner.CheckId(id);
            if (Role != "david") throw new Problem("当前角色仅可查看规划。", 403);
            var before = Find(id, false);
            if (action == "restore")
            {
                if (!CanRecycle || Find(id, true) == null) throw new Problem("回收站里没有可恢复的这条规划。");
                return Json.Obj("action", "restore", "id", id);
            }
            if (action == "create")
            {
                if (before != null || Find(id, true) != null) throw new Problem("ID 已存在，请刷新。");
            }
            else if (before == null) throw new Problem("条目不存在或已经移入回收站，请刷新。");
            if (action == "delete") return Json.Obj("action", "delete", "id", id);
            if (action != "create" && action != "update") throw new Problem("操作无效。");
            return Json.Obj("action", "put", "item", Planner.Merge(before, fields, id));
        }
    }
}
