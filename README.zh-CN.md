# B.A.I.Z.E. · 白泽

**B**oundary-**A**ware **I**nteraction **Z**one for **E**ntities<br>
面向多实体的边界感知交互区

*The infrastructure for intelligent organizations.*

[English](README.md) · [协议与状态机](docs/protocol.md) · [接入手册](docs/setup.md) · [安全边界](SECURITY.md) · [下载](https://github.com/kforris/baize/releases)

工程师签字同意了一项方案，执行前他的授权被撤销了。旧签名还算数吗？白泽在提交时重新核验权限，保留原签名和未完成的责任，阻止旧批准继续生效。

白泽把《Boundary Is the Answer》中的个人边界和组织边界做成可运行的协作协议。每个人带着自己的 AI 加入项目。组织发出带权限和期限的邀请，成员只交出双方同意的能力和共享范围。界面由本地 Agent 生成。

## 三分钟试用

准备 Node.js 22.16 或更新的 22 系列，也可使用 Node.js 24。在可联网的电脑下载 [离线包](https://github.com/kforris/baize/releases/download/v0.1.0-alpha.1/baize-0.1.0-alpha.1.tgz)，对照同一发布页的 SHA256SUMS.txt 核验。把包带到离线电脑，在空目录执行以下命令。

```sh
tar -xzf baize-0.1.0-alpha.1.tgz
node package/bin/baize.js demo
node package/examples/quickstart.js
```

也可以从源码运行。首次安装依赖需要联网或预备缓存。

```sh
git clone https://github.com/kforris/baize.git
cd baize
npm ci --ignore-scripts
npm run check
```

演示使用三把临时签名密钥和内存数据库，无需调用模型。看到 SQLite 实验性功能提示时可继续查看后面的 JSON。

1. Agent 提议把模拟刻度从 40 调到 42。它尝试自批，被拒绝。
2. 复核人签字。此时刻度仍为 40。
3. 操作人模拟提交，程序复查权限、签名、有效期、版本和范围，刻度变成 42。
4. 业务方验收。对客户的答复仍记在原负责人名下。
5. 新负责人明确接手，再记录履行证据，承诺才结清。

## 接到自己的 Agent

- [接入手册](docs/setup.md)涵盖建立加密身份库、初始化、邀请、核对、认领、交付、撤权和班次交接。
- 用 [Skill](skills/baize/SKILL.md) 指导本地 Agent。MCP 只开放 `baize_view`、`baize_claim` 和 `baize_deliver`，不向 Agent 开放人工批准。
- 读取 [UI Boundary Schema](schemas/ui.schema.json) 自行渲染，遵守每张卡片的动作列表。执行时会重新核对权限。
- 组织内部保留签名日志和班次凭证。跨组织模式仅导出一个根摘要，不自动上链。
- 个人经验可单独保存在 [Boron Context](https://github.com/kforris/boron-context)。白泽无需接入 Boron 即可独立运行。

## 首版边界

这是单台可信主机上的开发者预发布版。只能模拟操作，不能控制真实设备。工卡接口尚未通过实体硬件验证。请勿向不受信任的参与者开放数据库或他人密钥。离线凭证需另存，才能识别数据库被替换或截短的情况。详见[安全说明](SECURITY.md)。

请使用本仓库或 GitHub 发布包。npm、PyPI 上的同名包属于其他项目。
