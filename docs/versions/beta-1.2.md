# Beta 1.2 · Enterprise invitations and review · 企业邀请与验收

`v1.2.0-beta.1` · [Plan / 验收目标](../plans/beta-1.2.md) · [History / 版本沿革](../../CHANGELOG.md)

The server SDK accepts candidate proposals and company invitations. A signed Slack button can accept one submitted version. All tests used synthetic accounts, a local workspace and a simulated Slack endpoint.

## 接入企业系统

在服务端用 `baize/enterprise` 的 `verifyEmployee({issuer, audience, publicKey})` 和 `enterprise({verify, lookup})`。本版接受签发时间在 15 分钟内、带过期时间的 RS256 `at+jwt`。绑定可信签发者、应用受众和公钥。宿主负责登录、密钥轮换和保护工作台会话。不要把企业会话凭据交给前端。

每次 `lookup({issuer, subject}, permission, resource)` 按企业目录和具体项目返回 `{active, permissions, accountId, client}` 或拒绝。`client` 是员工对应的独立工作台会话。Slack 的身份来源形如 `slack:T1`。请明确映射两个来源的稳定身份。显示名不能用于授权。工作台原有账号入口依然独立，企业部署需限制绕开宿主的直接访问。

```js
const sample = {
  kind: 'interview',
  title: 'Compare two options',
  sample: 'Option A costs 5. Option B costs 7.',
  criterion: 'Give the difference and state the unit.',
  reviewedForSharing: true,
  days: 1
}
const invitation = await office.invite(accessToken, 'interview-17', sample)
```

- 企业发起后用 `person.call('preview', invitationFields)` 和 `person.join(id, invite)`。`invitationFields` 仅含 `id` 和 `invite`。候选人发起用 `proposeSample(person, key, sample)`，企业核对后调用 `office.join(accessToken, id, invite)`。邀请链接可读到试作内容，请先人工脱敏。面试只允许一名助手起草，最长两小时，最晚到项目截止时。
- 选择 `kind: 'contract'` 后，负责人先邀请接手人成为读者。再用 `office.transfer(accessToken, id, turn, member)` 提出交接。两位交付人分别确认后，原交付人失去访问权，原期限保留。查看[完整演练](../../test/office.test.js)。
- 从 `baize/slack` 创建 `slackReview({file, team, channel, app, signingSecret, token, office})`。将工作台的 `submitted` 事件传给 `notify`，只发送项目短编号、回执和确认按钮。为每个授权频道绑定独立实例。按 [Slack 请求签名](https://docs.slack.dev/authentication/verifying-requests-from-slack/) 将原始 Buffer 和小写请求头传给 `receive`。宿主负责 HTTPS、及时应答和失败告警。`status(id, receipt)` 返回 `uncertain` 时人工对账，禁止自动重发。

## 隔离验收

`npm run check` 共通过 73 项。重启后重复通知仍只发一次。过期签名、不同租户、同名错账号、失效角色、旧回执均不能验收。未连接真实身份提供方或 Slack 工作区。邀请到开工三分钟的目标待真人测量。
