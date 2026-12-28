# Beta 1.0.1 · Consistent permission checks · 统一权限判断

[Implementation and test record · 开发与验收记录](../versions/beta-1.0.1.md)　[Release history](../../CHANGELOG.md) · [Beta 1.0 findings](../beta-review.md) · [Plan v1](../plan-v1.zh-CN.md)

A user allows publishing on an internal network. Personal must preserve the destination restriction or ask the person to clarify it. An assistant that can draft locally may still lack permission to share a proposal.

用户说「可以发布，仅限内网」时，系统必须保留目的地限制。如果无法表达这个条件，就应暂停整条建议。助手获准在本地起草，也需要另外核对能否向组织提交参与申请。

## Reproduce the gaps · 当前复现方式

| Beta 1.0 input | Observed result · 当前表现 | Acceptance target · 验收目标 |
| --- | --- | --- |
| `可以发布，仅限内网` | Parser skips the qualifier · 限定条件被跳过 | Preserve the scope or require clarification before saving any broader grant · 不能保存成无条件允许 |
| `可以改代码，但不要改生产环境` | Edit becomes an unrestricted suggestion · 遗漏生产环境例外 | Changing the environment forces a new check · 切换环境后重新核对 |
| `read=allow`, `draft=allow`, `share=deny` | A simulated resident calls `apply` · 常驻助手尝试申请 | Zero outgoing applications through the worker and guarded bridge · 两条路径都不能发出申请 |
| OpenCode native listing | SDK calls succeeded while the native list was empty · SDK 可用，原生列表为空 | In a clean project, register, list, invoke and restart the actual client · 实际客户端在重启后仍能发现并调用工具 |

## Evidence to collect · 复核记录

Run the same fixtures through the [language parser](../../src/personal/language.js), [bridge](../../src/workspace/bridge.js) and [resident worker](../../src/workspace/resident.js) where applicable. Count calls at a local test receiver. Keep the original environment, tool versions, reproduction steps and results. A successful SDK test alone cannot close the native-client issue.

请给每个失败样例补回归测试。用隔离接收端统计实际外发次数，分别记录原生客户端与 SDK 的结果。只保留脱敏的运行环境、版本、步骤和结果。
