# Beta 1.2 · Organization invitations and embedded review · 企业邀请与内嵌验收

[Implementation and test record · 开发与验收记录](../versions/beta-1.2.md)　[Release history](../../CHANGELOG.md) · [Previous proposal](beta-1.1.md) · [Current SDK example](../../examples/enterprise.js)

A candidate can propose a work sample from a personal workspace. A company can invite the same person from its own system. Both sides should see the same current agreement and delivery receipt.

求职者可以从个人工作区提出试作，企业可以从已有系统发出邀请。双方看到同一份有效约定和交付回执。试点前先用虚构材料走完整个流程。

## First workflows · 首批场景

| Scenario · 场景 | What the pilot must demonstrate · 验收目标 |
| --- | --- |
| Work sample · 面试试作 | Preview a sanitized assignment, approve one assistant and end access at expiry · 预览脱敏任务，限定助手，到期终止访问 |
| Contractor · 外部协作 | Transfer an unfinished obligation with explicit consent and preserve its deadline · 原交付人和接手人确认后转交，保留原期限 |
| Internal review · 跨部门评审 | Confirm organizational identity separately from display name and check current role on every decision · 核验企业身份和实时角色，避免以显示名称代替授权 |
| Embedded review · 内嵌验收 | Connect one office platform, accept a specific receipt and deduplicate repeated notifications · 先打通一个办公平台，同一回执重复通知只记录一次 |

## Pilot record · 试点记录

Start with one authorized employer and a consenting contributor. Agree on the platform, permitted data, retention and exit procedure before sending an invitation. Record time to first useful action, clarification requests, revocation results and the final receipt. The proposed time from invitation to work is three minutes.

真实试点有待安排。先与参与方约定允许使用的数据、保留期限和退出方式。记录邀请到开工的实际用时、需要澄清的问题、撤权结果和最终回执。三分钟是待验证目标。平台选择和企业统一登录仍待验证。
