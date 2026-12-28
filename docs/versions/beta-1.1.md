# Beta 1.1 · One-time approval · 原对话单次批准

`v1.1.0-beta.1` · [Plan / 验收目标](../plans/beta-1.1.md) · [History / 版本沿革](../../CHANGELOG.md)

Run `node /absolute/path/to/baize/bin/baize.js setup` in your project to preview available clients. Add `codex --apply` or `opencode --apply` to register the read-only Personal tool. For an existing workspace connection, enable `BAIZE_PERSONAL_GUARD=1`. The bridge can then ask for a single decision in an MCP client that supports form elicitation.

1. 默认预览只查看程序路径和项目标记。明确选择客户端后才读取对应配置。Codex 注册在用户配置，OpenCode 注册在项目目录。同名配置不同会停止。重复执行不重复添加。
2. 先设「可以改代码和跑测试，公开发布前先问我」。Windows 上用 `npm run check:native` 在隔离目录中实测 Codex CLI 0.149.0 与 OpenCode 2.6.3。两者原生进程均对修改、测试和发布返回允许、允许和先问。读写规则使用同一个 Personal 目录。一次自动注册加复查各约 1 至 2 秒，未计真人阅读和决策时间。
3. 单次授权走工作台的 `connect`。接收方以工作台地址和请求编号标识。表单显示正文、版本或认领编号、助手标识、费用和原因。只允许一次的凭据由桥自行核销。若取消、要求修改、超时、权限变化或客户端不支持表单，请求停在本机。工作台收到时仍检查当前授权。回执不明时先核对结果。
4. `npm run check` 通过 70 项测试。独立 MCP 测试客户端对本机接收端完成 1 次交付，拒绝、要求修改和撤权均未外发。测试另覆盖收件人、内容、执行者、模型、费用、环境和组织规则变化。当前桥只知道配对身份，无法察觉同一凭据背后未报告的模型变化。

原生测试覆盖规则查询。表单自动续办通过 MCP 测试客户端验证，尚未在两个客户端的真人对话中验收。普通 shell、网页和未接入的工具不会自动受控。
