# B.A.I.Z.E.

**B**oundary-**A**ware **I**nteraction **Z**one for **E**ntities<br>
面向多实体的边界感知交互区

*The infrastructure for intelligent organizations.*

[English](README.md) · [协议与状态机](docs/protocol.md) · [版本沿革](CHANGELOG.md) · [原始规划](CHANGELOG.md#proposals) · [接入手册](docs/setup.md) · [安全边界](SECURITY.md) · [下载](https://github.com/kforris/baize/releases)

你可以让助手直接改代码、跑测试，发布前先问你。换个工具，只要接入了同一份本地规则，得到的答复就一样。工具自行决定是否拦截操作。到了共享黑板，工作台会在起草和交付时再次核验授权。

在当前源码中运行 `npm ci --ignore-scripts` 和 `npm run personal`。参见[试用手册](docs/beta.md)和[逐版验收记录](CHANGELOG.md#development-records)。

## 从源码试用 Beta 1.3

运行 `npm run demo:team`，看三个本地助手如何分配 8 分预算并在换人后交付。[示例](examples/cooperate.js)无需账号。个人使用先看[客户端接入](docs/versions/beta-1.1.md)。接入企业服务时看[邀请与验收](docs/versions/beta-1.2.md)。[协作指南](docs/versions/beta-1.3.md)说明如何把一条经验带到 Boron Context。

## Beta 1.0 历史下载与已知问题

[Windows x64 便携包](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/Baize-1.0.0-beta.1-Windows-x64.zip) · [Linux amd64 自托管包](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/Baize-1.0.0-beta.1-Self-hosted.zip) · [校验值](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/SHA256SUMS.txt)

**请用虚构项目试用。** 输入「可以发布，仅限内网」时，解析器可能丢掉「仅限内网」。保存前请逐项检查。常驻助手在禁止分享时仍可能提交参与申请，敏感项目请勿开启自动申请。OpenCode 原生列表尚未通过验证。详见[试用限制](docs/beta-review.md)。

解压 Windows 便携包，双击 `Start-Personal.cmd`。从源码运行时，使用 Node.js 22.16 或更新的 22 系列，在仓库根目录依次运行 `npm ci --ignore-scripts` 和 `npm run personal`。打开[个人边界](http://127.0.0.1:4191/)，点「开发」，核对三项改动后保存。无需注册。在同一目录运行 `node bin/baize.js personal check publish`，应看到 `ask`。

[个人设置和部署指南](docs/beta.md) · [第一版正式规划](docs/plan-v1.zh-CN.md) · [验收记录与限制](docs/beta-review.md)

## 邀请别人一起工作

如果团队想让外部协作者带自己的 Agent 入组，可以先用一份虚构简报试试限时授权和按版本验收。[早期接入提案](docs/roadmap.zh-CN.md)解释了何时沿用现有工具。当前部署步骤见 [Beta 手册](docs/beta.md)。

候选人可以向团队提议做一次试作，团队也能直接发邀请。加入前，双方都能看到任务材料和验收标准。受邀同事可以写笔记，负责人可以退回某一版要求修改，或确认验收。

准备 Node.js 22.16 或更新的 22 系列，也可使用 Node.js 24。在当前源码根目录依次运行 `npm ci --ignore-scripts` 和 `npm run web`。打开[本机工作台](http://127.0.0.1:4190/)，创建企业账号，选一个模板生成邀请函。用隐私窗口打开邀请链接，创建另一个个人账号即可试完双方的流程。

想先看一遍助手怎样申请权限，可以双击便携包的 `Try-Agent.cmd`，或安装依赖后运行 `node bin/try-agent.js`。本机规则助手会申请起草录音邀请。先允许阅读简报，再核对申请、允许起草，到黑板查看私人草稿。演练用虚构材料和独立临时数据库，不会发送邮件。

在正式工作台的「我的 Agent」中配对一次，选中邀请后先发送摘要。你单独同意后，助手才能读取简报。助手能通过 MCP 或 [A2A 消息接口](docs/agent-connection.md)提交计划。批准后你将成为交付人，助手也会获得本项目的权限。你可以缩小权限或拒绝。交付人和负责人都能撤销，退回修改后要重新授权。

服务代管签名密钥，保存任务正文。账号名称由本人填写。本机链接只能在同一台电脑上打开。跨设备配置见[工作台指南](docs/workspace.md)。[旧版双角色练习](http://127.0.0.1:4190/legacy)仍可使用。下方示例与网页工作台使用同一份 Beta 1.0 离线包。

## 试一次任务交接

准备 Node.js 22.16 或更新的 22 系列，也可使用 Node.js 24。在可联网的电脑下载 [离线包](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/baize-1.0.0-beta.1.tgz)，对照同一发布页的 SHA256SUMS.txt 核验。把包带到离线电脑，在空目录执行以下命令。

```sh
tar -xzf baize-1.0.0-beta.1.tgz
node package/bin/baize.js demo
node package/examples/quickstart.js
```

也可以从源码运行。首次安装依赖需要联网或预备缓存。

```sh
git clone https://github.com/kforris/baize.git
cd baize
npm ci --ignore-scripts
npm run demo
node examples/quickstart.js
npm run check
```

演示使用三把临时签名密钥和内存数据库，无需调用模型。看到 SQLite 实验性功能提示时可继续查看后面的 JSON。

1. Agent 提议把模拟刻度从 40 调到 42。它试着给自己的方案签字，任务板拒绝了这次操作。
2. 复核人签字。此时刻度仍为 40。
3. 操作人提交变更。程序复查权限、签名、有效期、版本和范围，通过后才把刻度调到 42。
4. 业务方验收后，状态变为 `accepted`。原负责人仍欠客户一个答复。
5. 新负责人明确接手，再记录履行证据，承诺才结清。

## 接到自己的 Agent

- [接入手册](docs/setup.md)涵盖建立加密身份库、初始化、邀请、核对、认领、交付、撤权和班次交接。
- 用 [Skill](skills/baize/SKILL.md) 指导本地 Agent。独立命令行的 MCP 接口只开放 `baize_view`、`baize_claim` 和 `baize_deliver`，不向 Agent 开放人工批准。
- 读取 [UI Boundary Schema](schemas/ui.schema.json) 自行渲染，遵守每张卡片的动作列表。执行时会重新核对权限。
- 组织内部保留签名日志和班次凭证。跨组织模式仅导出一个根摘要，不自动上链。
- 个人经验可单独保存在 [Boron Context](https://github.com/kforris/boron-context)。B.A.I.Z.E. 可以独立运行。

## 当前版本的限制

这是单台可信主机上的 Beta 试用版。演示只会调整模拟刻度，不能控制真实设备。工卡接口尚未通过实体硬件验证。请勿向不受信任的参与者开放数据库或他人密钥。离线凭证需另存，才能识别数据库被替换或截短的情况。详见[安全说明](SECURITY.md)。

请使用本仓库或 GitHub 发布包。npm、PyPI 上的同名包属于其他项目。
