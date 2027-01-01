using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.RegularExpressions;
using Map = System.Collections.Generic.Dictionary<string, object>;

namespace CarePlanner
{
    // Suggestions are a separate resource, not board changes. Neither a status nor a
    // planId supplied by an AI is a decision. Only the Care web UI makes decisions.
    internal static class Suggestions
    {
        internal static readonly string[] Kinds = { "task", "competition", "project", "enrichment", "exam" };
        internal const string IdPattern = "^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$";
        internal const string SchoolPattern = "^https://ror[.]org/[a-z0-9]+$";
        static readonly string[] Fields = {
            "id", "question", "title", "kind", "reason", "notes", "duration", "date", "start", "end", "schoolId"
        };
        static readonly string[] States = { "pending", "later", "accepted", "dismissed" };
        static readonly string[] Origins = { "mcp", "guide", "claudy" };

        static void Text(Map data, string key, int max, bool required)
        {
            if (!required && !data.ContainsKey(key)) return;
            var value = Json.Get(data, key) as string;
            if (!Planner.ValidText(value, max) || (required && String.IsNullOrWhiteSpace(value)))
                throw new Problem(key + " 请填写" + (required ? "非空" : "") + "文本，最多 " + max + " 个字符。");
            if (Planner.Sensitive(value)) throw new Problem("请移除建议中的授权凭据。");
        }

        static int Minutes(string value)
        {
            DateTime time;
            if (value.Length != 5 || !DateTime.TryParseExact(value, "HH:mm", CultureInfo.InvariantCulture,
                DateTimeStyles.None, out time)) throw new Problem("建议时间请按 HH:mm 填写。");
            return time.Hour * 60 + time.Minute;
        }

        static void Validate(Map data, bool sending)
        {
            string id = Planner.CheckId(Json.Text(data, "id"));
            if (sending && id[14] != '4') throw new Problem("请为新建议使用一个小写 UUID v4，重试时保留同一个 ID。");
            Text(data, "question", 240, true);
            Text(data, "title", 160, true);
            Text(data, "reason", 600, false);
            Text(data, "notes", 1200, false);
            if (!Kinds.Contains(Json.Text(data, "kind"))) throw new Problem("建议类别应为 task、competition、project、enrichment 或 exam。");
            if (data.ContainsKey("schoolId"))
            {
                // A catalogue key, never a URL to fetch. Only the server can verify exact membership.
                string school = Json.Text(data, "schoolId");
                if (school.Length > 260 || school.IndexOf('\n') >= 0 || !Regex.IsMatch(school, SchoolPattern))
                    throw new Problem("schoolId 应为目录中的完整 https://ror.org/ 标识；不确定时请省略。");
            }

            int duration = 0;
            if (data.ContainsKey("duration"))
            {
                duration = (int)Json.Number(data["duration"], 180, "duration");
                if (duration < 10) throw new Problem("建议时长应为 10 至 180 分钟。");
            }
            if (!data.ContainsKey("date") && !data.ContainsKey("start") && !data.ContainsKey("end")) return;
            string day = Json.Text(data, "date"), start = Json.Text(data, "start"), end = Json.Text(data, "end");
            if (day.Length != 10 || start == "" || end == "")
                throw new Problem("请同时填写建议的 date、start、end，或全部省略。");
            Planner.CheckDay(day);
            int span = Minutes(end) - Minutes(start);
            if (span < 10 || span > 180 || (duration != 0 && span != duration))
                throw new Problem("建议须同日正序、时长 10 至 180 分钟，且与已填 duration 一致。");
        }

        internal static void CheckRequest(Map args)
        {
            Json.Keys(args, Fields);
            Validate(args, true);
        }

        // Explicit projection only: never forward raw response properties or arbitrary error bodies.
        static Map Item(object raw)
        {
            var src = raw as Map;
            if (src == null) throw new FormatException();
            var item = new Map();
            foreach (string key in Fields)
            {
                object value = Json.Get(src, key);
                if (value == null) continue;
                if ((key == "schoolId" || key == "date" || key == "start" || key == "end") && (value as string) == "") continue;
                item[key] = value;
            }
            Validate(item, false);
            string status = Json.Text(src, "status"), origin = Json.Text(src, "origin");
            if (!States.Contains(status) || !Origins.Contains(origin)) throw new FormatException();
            item["status"] = status;
            item["origin"] = origin;
            item["createdAt"] = Json.Number(Json.Get(src, "createdAt"), Json.MaxInt, "createdAt");
            if (Json.Get(src, "decidedAt") != null)
                item["decidedAt"] = Json.Number(src["decidedAt"], Json.MaxInt, "decidedAt");
            if (Json.Get(src, "planId") != null && (src["planId"] as string) != "")
                item["planId"] = Planner.CheckId(Json.Text(src, "planId"));
            return item;
        }

        internal static Map Parse(string text, string sentId)
        {
            try
            {
                var result = Json.Decode(text) as Map;
                long version = Json.Number(Json.Get(result, "version"), Json.MaxInt, "version");
                if (sentId != null)
                {
                    var item = Item(Json.Get(result, "item"));
                    // An idempotent replay can already have a web decision. Never reset its status.
                    if (Json.Text(item, "id") != sentId || Json.Text(item, "origin") != "mcp") throw new FormatException();
                    return Json.Obj("version", version, "item", item);
                }
                var rows = Json.Get(result, "items") as object[];
                if (rows == null) throw new FormatException();
                var items = rows.Select(Item).ToArray();
                if (items.Select(i => Json.Text(i, "id")).Distinct().Count() != items.Length) throw new FormatException();
                return Json.Obj("version", version, "items", items);
            }
            catch (Exception)
            {
                throw new Problem("建议回执不完整或不匹配。请用 scholar_inbox 或 Care 网页核对，不要重新生成 ID 重发。");
            }
        }
    }
}
