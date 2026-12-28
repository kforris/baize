# Beta 1.3 · Shared board and Boron Context · 多方协作与经验迁移

`v1.3.0-beta.1` · [Plan / 验收目标](../plans/beta-1.3.md) · [History / 版本沿革](../../CHANGELOG.md)

Run `npm run demo:team` from the source tree. Three local workers compare shipping times, check the units and prepare a table. A replacement takes over after both contributors confirm. A reviewer accepts version 6. The optional Boron adapter stages only a separately approved lesson.

## 试一次自动分工

运行[示例](../../examples/cooperate.js)时，研究助手和排版助手各有 4 分额度。研究助手把其中 1 分分给核对单位的子助手。三项任务合计 8 分。示例用本地函数模拟助手，不调用外部模型。

1. 在宿主服务中从 `baize/cooperation` 导入 `cooperation`。每个项目用独立 SQLite 文件。先用 `cooperation(file, options)` 创建，再用 `cooperation(file)` 重新打开。宿主验证身份并绑定调用者。不要让客户端直接传入操作者身份、接触数据库或注册任意代码。
2. `summary` 只给公开问题。参与者用 `volunteer` 登记技能。`discover` 找到人选后，明确授予 `read` 才能看受限黑板。委派要同时满足上级能力、权限、期限和剩余额度。委派额度是上限，真正执行时再核对全项目和整条授权链。
3. `dispatch(sender, task, workers)` 在已获授权、技能相符的直接下级中挑选可用助手。`run` 可以指定助手。宿主提供受信的回调，只收到摘要和当前任务。回调需自行遵守实际费用和外部系统的权限限制。撤权能阻止后续写入，不能撤销已发出的外部操作。
4. 工作前按整数分预留，任务编号绑定执行者、内容、技能和费用。回执丢失时 `uncertain` 会保留预留。重新打开项目并检查 `board`，核实外部交付后由复核人用 `finish` 补录证据。同一编号不会重新执行。这里的费用是本地台账。
5. 原责任人和接手人分别 `confirm` 后才转移责任。接手人要有独立授权，原授权按需 `revoke`。复核人核对提案版本、异议和未结任务后才能 `accept`。已验收项目可以独立使用，无需安装 Boron。

## 把经验带到个人项目

先由复核人用 `approveLesson` 选择经验和适用条件。个人宿主明确选择本机 Boron 路径、私有目录和项目后，再从 `baize/boron` 调用 `stageLesson(project, reviewer, lessonId, {cli, home, key})`。只带来源短编号、已验收版本、经验和限制。人工检查这些文字是否含敏感信息。不会复制原材料、授权、成本或未履行承诺。

设置 `BAIZE_BORON_CLI` 为可信 Boron 构建产物 `dist/cli.js` 的绝对路径，执行 `npm run check:boron`。脚本在临时目录用 Boron Context 0.10.0-beta.1 创建一条 `evidence` 候选记录。首次返回 `staged`，重试返回 `existing`，审核和共享均为关闭。请在 Boron 内单独复核。

## 回归结果

`npm run check` 通过 79 项测试。[并发和恢复测试](../../test/cooperation.test.js)用两个独立 Node 进程争用最后 5 分，一项成功，另一项因余额不足停止。重启、撤权和交接都保留了原责任或回执。当前实现面向受信的单机服务端，使用单项目数据库，尚未验证多主机负载和真人协作。跨企业市场与贡献凭证留待后续版本。
