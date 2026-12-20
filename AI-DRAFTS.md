# 小词窝 · GPT 私人草稿

此版本提供两条独立的路径。它不写入正式心情、留言、Care 学习目标或 Lynn 的记录，也不会自动发送。

- 写入：`POST /ai/v1/drafts`，`Content-Type: application/json`，使用独立的 `AI_DRAFT_TOKEN`。只接收 `kind`（`mood` / `letter` / `note`）、`text`（不超过 3000 字符）和 `requestId`（UUID v4）。成功回执只含草稿编号、类别、创建时间与状态，不回传正文；同编号同内容可安全重试，改正文则返回 409。
- 查看：登录现有 Care 页面，展开「GPT 私人草稿」后读取或复制正文。只能用正常 Care/管理员会话读取；AI 写入令牌不能读任何草稿。显示最近七天，最多 100 条；过期条目不再可见，并在后续有效写入时清除。界面不自动发送或覆盖浏览器草稿。

## 部署与权限

1. 在预览环境验证 D1 迁移 `0036_david_ai_drafts.sql`，确认正式库的待执行迁移清单，再由项目维护者批准并应用正式迁移。
2. 部署 worker 和 Care 前端。独立的 32 随机字节（64 个小写十六进制字符）作为 Worker secret `AI_DRAFT_TOKEN`，不要复用任何现有令牌。没有有效 secret 时写入口关闭。不要把密钥放入 Git、URL、前端、聊天或命令参数；在本地终端通过安全的密钥管理方式注入 `LYNN_DRAFT_TOKEN`。移除或轮换 Worker secret 即可关闭或撤销写入。
3. 用测试草稿验证正式入口和 Care 可见性，不用真实私信，不在成功之前切换既有流程。

## CLI（不调用 OpenAI API）

Node.js 20+：

```powershell
node tools/lynn-draft.mjs mood .\draft.txt
```

如果响应失败，可把输出的请求 UUID 作为第三个参数重试同一个内容，避免重复收件。

## ChatGPT 接入

普通 ChatGPT 对话不会自动获得此 HTTP API。若账号或工作区支持具有写权限的自定义 MCP，下一步是接入带用户认证的 MCP 适配层，仅暴露 `save_lynn_draft`，不要暴露发布、读取私信或管理权限。CLI 可独立使用；此提交并未创建 ChatGPT 插件。

本地验证：`node tools/test-ai-drafts.mjs`（测试暂用 Node.js 24 和内存 SQLite，不连接正式数据）。

## 私人 CLI 的读取用法

```powershell
node tools/lynn-draft.mjs list
node tools/lynn-draft.mjs read messages
node tools/lynn-draft.mjs export messages .\my-messages.json
node tools/lynn-draft.mjs export all .\lynn-shared-data.json
node tools/lynn-draft.mjs mood .\today.txt
```

`list`、`read`、`export`、`photo` 使用独立的 `AI_CONTENT_TOKEN`；`stats` 使用 `AI_READ_TOKEN`。这些令牌都只在你自己的终端通过密码管理器注入；不要贴到聊天、网页、启动参数或 Git。导出不改变已读状态，只写新文件，包含目前服务器仍保留的共享内容；没有加入任何一方的私人便签、设备本地数据、登录凭据或未开放的信息。共享数据仍是私人资料，导出文件不要上传或保存在共享目录。图片原件不随 JSON 导出，可通过 `photo <编号> <新文件>` 单独取。

`mood` 回执给出北京时间日期。在 Care 的「GPT 私人草稿」可把同日草稿填进原来的心情框；这只是填字，不会保存或分享，也不会覆盖你正在改的内容。CLI 没有发出、覆盖正式心情和擦除白板的命令。

白板命令只显示当前可见项目，不把已擦掉的笔记正文放回导出。

## CLI 画廊：本机画稿 → 私人预览 → 共享白板

```powershell
node tools/lynn-draft.mjs draw meteor .\meteor.json
node tools/lynn-draft.mjs draw from .\custom.json .\drawing.json
```

`draw` 不联网、无需密钥，只新建本机文件、不覆盖旧画稿。自定义 JSON 形如 `{"format":"lynn-board-drawing","version":1,"strokes":[{"color":0,"points":[100,100,400,400]}]}`。坐标为归一化整数 0–1023，按 x,y 排列；颜色 0 紫、1 蓝、2 玫瑰、3 绿。每幅 1–180 笔，每笔最多 128 个坐标点，文件最多 1 MB。字母之间请抬笔分段；每段单独写成一个 stroke，不用连线凑笔数，只接受线段坐标，不接受 HTML、SVG 脚本或网址。

用 David 的房间进入走廊白板，点「导入 CLI 画稿」选文件。预览只在本机白板对话框出现，关闭或取消不提交。想共享时再点「贴到共享白板」并确认；这一操作使用房间自己的已登录同步，不给 CLI 增加白板写权限。
