# Beta 1.3 · Multi-agent work on a shared board · 共享黑板上的多方协作

[Implementation and test record · 开发与验收记录](../versions/beta-1.3.md)　[Release history](../../CHANGELOG.md) · [Previous proposal](beta-1.2.md) · [Plan v1](../plan-v1.zh-CN.md)

A researcher, a designer and a reviewer bring their own assistants to one project. A shared board tracks the question, evidence, disagreement and approved result. Direct requests between assistants carry only the scope needed for that exchange.

研究、设计和复核人员各自携带助手进入同一项目。共享黑板保存问题、证据、分歧与结论。定向请求只携带这次协作所需的信息。

## Scenario · 验收场景

1. Publish a minimal summary and discover collaborators by declared skills. Require separate consent before anyone reads restricted evidence. 先发布最小摘要，再按能力发现协作者。受限资料单独授权。
2. Delegate one subtask. The child agent must inherit a narrower or equal scope, a bounded lifetime and a share of the remaining budget. 子助手不能扩大权限、延长期限或突破剩余预算。
3. Have two assistants compete for the last budget allocation. Check authority and remaining funds together at the point of commitment. 两个助手并发申请最后一笔预算。提交时一起核对权限与余额，仅允许一次有效扣减。
4. Replace the researcher mid-task. Keep permitted evidence available, verify the replacement’s authority and keep obligations with the original contributor until a handover is accepted. 中途换人时保留允许复用的证据，重新核对权限，未确认交接前原责任人继续负责。
5. Let the reviewer accept a specific version. Offer only approved lessons to [Boron Context](https://github.com/kforris/boron-context) with a source, version and reuse limits. 验收后，仅将获准的经验连同来源、版本与适用条件交给 Boron Context。

## Evidence · 验收材料

Replay the sequence after a restart, a lost receipt and a withdrawal of access. Compare the final board, spending record and open obligations. Test with and without Boron Context. The integration and organization-wide budget are proposed work.

分别演练重启、回执丢失和中途撤权。对照黑板最终状态、费用记录和未履行承诺。有无 Boron Context 都要能完成基本交付。跨企业公开市场与贡献凭证留待后续讨论。
