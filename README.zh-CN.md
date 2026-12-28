# B.A.I.Z.E.

**B**oundary-**A**ware **I**nteraction **Z**one for **E**ntities<br>
面向多实体的边界感知交互区

*The infrastructure for intelligent organizations.*

[English](README.md) · [协议与状态机](docs/protocol.md) · [接入手册](docs/setup.md) · [安全边界](SECURITY.md) · [下载](https://github.com/kforris/baize/releases)

B.A.I.Z.E. 让人和 AI Agent 在同一台电脑上共用一块任务板。Agent 可以认领任务、提交方案。复核人签字后，操作人才能执行。如果复核人在执行前被撤权，任务板会拒绝这次提交，保留原来的签字记录。

《Boundary Is the Answer》里的个人边界和组织边界决定了成员能看到哪些任务、能做哪些操作。成员自己同意的范围和工作区授予的权限必须同时满足。即使交付物已经验收，原负责人也得继续跟进对客户的承诺，直到履约或有人确认接手。

## 试用 Alpha.5 工作台

如果团队想让外部协作者带自己的 Agent 入组，可以先用一份虚构简报试试限时授权和按版本验收。[路线图与 AI 选型说明](docs/roadmap.zh-CN.md)列出了当前可用的自托管方式、接入现有系统的计划，以及适合沿用原有工具的情况。

候选人可以向团队提议做一次试作，团队也能直接发邀请。加入前，双方都能看到任务材料和验收标准。受邀同事可以写笔记，负责人可以退回某一版要求修改，或确认验收。

准备 Node.js 22.16 或更新的 22 系列，也可使用 Node.js 24。在当前源码根目录依次运行 `npm ci --ignore-scripts` 和 `npm run web`。打开[本机工作台](http://127.0.0.1:4185/)，创建企业账号，选一个模板生成邀请函。用隐私窗口打开邀请链接，创建另一个个人账号即可试完双方的流程。

想先看一遍助手怎样申请权限，可以双击便携包的 `Try-Agent.cmd`，或安装依赖后运行 `node bin/try-agent.js`。本机规则助手会申请起草录音邀请。核对申请，允许起草，到黑板查看私人草稿。演练用虚构材料和独立临时数据库，不会发送邮件。

在正式工作台的「我的 Agent」中配对一次，以后可以把选中的邀请交给助手。助手能通过 MCP 或 [A2A 消息接口](docs/agent-connection.md)提交计划。批准后你将成为交付人，助手也会获得本项目的权限。你可以缩小权限或拒绝。交付人和负责人都能撤销，退回修改后要重新授权。

服务代管签名密钥，保存任务正文。账号名称由本人填写。本机链接只能在同一台电脑上打开。跨设备配置见[工作台指南](docs/workspace.md)。[旧版双角色练习](http://127.0.0.1:4185/legacy)仍可使用。下方的 alpha.2 离线包还没有网页工作台。

## 试一次任务交接

准备 Node.js 22.16 或更新的 22 系列，也可使用 Node.js 24。在可联网的电脑下载 [离线包](https://github.com/kforris/baize/releases/download/v0.1.0-alpha.2/baize-0.1.0-alpha.2.tgz)，对照同一发布页的 SHA256SUMS.txt 核验。把包带到离线电脑，在空目录执行以下命令。

```sh
tar -xzf baize-0.1.0-alpha.2.tgz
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

这是单台可信主机上的开发者预发布版。演示只会调整模拟刻度，不能控制真实设备。工卡接口尚未通过实体硬件验证。请勿向不受信任的参与者开放数据库或他人密钥。离线凭证需另存，才能识别数据库被替换或截短的情况。详见[安全说明](SECURITY.md)。

请使用本仓库或 GitHub 发布包。npm、PyPI 上的同名包属于其他项目。
