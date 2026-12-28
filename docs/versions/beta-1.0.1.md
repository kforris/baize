# Beta 1.0.1 · Permission checks · 限制条件与权限核对

`v1.0.1-beta.1` · [Plan / 验收目标](../plans/beta-1.0.1.md) · [History / 版本沿革](../../CHANGELOG.md)

If a condition such as “internal only” cannot be saved, Personal now asks for clarification and proposes no permissions. The resident worker and the guarded MCP bridge both check sharing before applying to a project.

输入「可以发布，仅限内网」或「可以改代码，但不要改生产环境」。界面会提示重新说明，原规则保留。当前解析器只认识有限句式，无法自动验证内网目的地。空输入也不会使用示例文字申请权限。

- 在工作台设置 `BAIZE_PERSONAL_GUARD=1`。当 `read=allow`、`draft=allow`、`share=deny` 时，常驻助手和受控桥向接收端发出的申请均为 0。私人草稿和对外交付分别核验。未接入的工具仍由各自的权限系统管理。
- Windows 上运行 `npm run check`，68 项测试通过。`scripts/check-personal.cjs` 在桌面和手机宽度通过了导入、重载和项目禁止检查。
- `npm run check:native` 用 [OpenCode](https://opencode.ai/docs/mcp-servers/) 2.6.3 启动隔离服务，连接就绪后从客户端调用工具。重启前后，修改、测试、发布分别返回 `allow`、`allow`、`ask`。脚本最多等待连接 40 秒。初次空列表不足以判断注册失败。此项验证用到了客户端实验接口，未调用付费模型。
