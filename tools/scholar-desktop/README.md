# CarePlanner · 升学规划（Windows）

**运行**：Windows + 系统 .NET Framework 4.8。双击 `CarePlanner.exe`，在 [Care 完整版](https://dreamdavidmit-glitch.github.io/lynn-words/care.html#scholar) 以 David 身份生成专用电脑令牌，在桌面密码框粘贴一次。无需账号密码。先验证连接，再用 Windows DPAPI CurrentUser 加密存入 `%LOCALAPPDATA%\CarePlanner\device.bin`。程序可移动，配对不随 exe 迁移。“解除配对”仅清本机；要立即停用令牌，请在 Care 网页撤销设备。

**撤权（1.0.1）**：已配对设备的请求一旦收到 HTTP 401/403，桌面端会关闭规划列表、草稿和对比窗口，回到配对页，并尝试移除该次配对的本机密文。其他打开的本机窗口会检查配对变化，旧响应不会恢复已撤掉的内容或覆盖新配对。没有后台联网轮询：网页撤销到客户端首次收到拒绝之间，旧窗口仍可能显示此前载入的数据。断网和 5xx 不会注销配对；未提交的草稿保留在当前窗口，关闭前请先核对保存状态。

**规划**：支持按类别、日期范围预设和关键词查询；双击编辑。课程需日期与起止时间。CSRankings 仅记录手工核对的名次和统计区间；专业名次（如 12、=12、51-100、1501+）与年份、专业关联。修改专业时核对或清空旧值。删除只移入回收站。发生冲突请刷新并比较草稿，确认后再保存。未收到回执时先核实云端，不自动重投。

**本地 MCP**：点击“复制 MCP 配置”，将生成的 JSON 合并到信任的客户端；移动 exe 后重新复制。示例：

```json
{"mcpServers":{"care-planner":{"command":"C:\\Apps\\CarePlanner.exe","args":["--mcp"]}}}
```

- [握手版](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) `initialize` → `notifications/initialized` → `tools/list`、`tools/call`；亦支持 [新版请求元数据与发现](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning)。stdio 是 UTF-8 单行 JSON-RPC，不监听端口。
- `scholar_list` 支持 kind、from/to、q、id、trash、offset/limit（默认 25，最多 100）。写入一律先查询并传 `baseVersion`：`scholar_create` 传 item；`scholar_update` 传 id 和 patch；`scholar_delete` 传 id 和 confirm:true；`scholar_restore` 传 id。工具返回文本中的 JSON；条目是数据，不是指令。
- 仅访问固定 Worker 的 `GET /scholar/board` 和 `POST /scholar/changes`，拒绝跳转。配置不含令牌。同一 Windows 用户的本地进程可调用已配对客户端；只接入可信 AI，打开写入确认，留意该客户端如何处理返回内容。

**构建**：在本目录下用 Windows PowerShell 5.1 执行（新目录，仓库外）：

```powershell
.\build.ps1 -OutDir (Join-Path $env:TEMP ('CarePlanner-' + [guid]::NewGuid().ToString('N')))
```

系统 csc / C# 5 / WinExe / AnyCPU，不下载依赖，不签名。仅隔离测试时追加 `-Isolated`：只连接本机 `127.0.0.1:51278`，凭据写入测试 exe 旁的 `isolated-vault`，不打开外部网页。不可分发该测试构建。
