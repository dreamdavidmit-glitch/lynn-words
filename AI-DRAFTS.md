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
