# B.A.I.Z.E. Beta 源码试用手册

用虚构项目试用。Windows 包解压后，双击 `Start-Personal.cmd` 管理本机规则，双击 `Start-Baize.cmd` 打开工作台，双击 `Try-Agent.cmd` 练习一次私人起草。三个入口互相独立。关闭终端可停止对应服务。

从源码运行时，先用 Node.js 22.16 或更新的 22 系列执行 `npm ci --ignore-scripts`。离线 tgz 解开后进入 `package` 目录，依赖已随包提供。请保留完整目录。

## 快速接入与单次批准

在要工作的项目目录运行 `node /absolute/path/to/baize/bin/baize.js setup` 查看项目根目录和可用客户端。加上 `codex --apply` 或 `opencode --apply` 注册只读规则查询。保留安装目录。接入已有工作台的助手请用 `connect` 和 `BAIZE_PERSONAL_GUARD=1`。支持 MCP 表单的客户端可以在原对话中选 `once` 继续一次，`revise` 退回修改，`cancel` 取消。[查看接入范围与验证记录](versions/beta-1.1.md)。

## 组织接入

面试试作用脱敏样例。外包交接要保留原截止时间，原交付人和接手人都要确认。企业账号映射和 Slack 回执按钮由宿主服务接入。见[配置与隔离验收](versions/beta-1.2.md)。

## 演练多方协作

源码目录运行 `npm run demo:team`，查看三项工作、交接、总花费和最终验收版本。便携包可在解压目录运行 `runtime\node.exe package\examples\cooperate.js`。接入宿主和迁移到个人记忆见[多方协作与 Boron Context](versions/beta-1.3.md)。

## 先确定助手在哪个项目工作

在目标项目的目录中运行 `node /absolute/path/to/baize/bin/baize.js personal web`。Windows 可以把项目文件夹拖到 `Start-Personal.cmd` 上。先关掉另一个占用 4191 端口的 Personal 窗口。直接双击时项目是便携包所在目录。

打开 [Personal](http://127.0.0.1:4191/)，核对项目名。程序向上查找最近的 `.git` 或 `.baize-project`。找不到就使用当前目录。移动目录会改变项目编号。长期偏好跨项目生效。换电脑前导出，换好后导入并逐项核对。文件只带长期偏好和这个项目的规则。单次批准、历史、项目路径和组织凭据留在原机。

1. 选「长期偏好」，输入「可以改代码和跑测试，公开发布前先问我」。核对三项改动再保存。
2. 切到项目，输入「禁止发布」。在「试一次操作」核对公开发布，应看到项目禁止。在另一个项目核对，仍然要先问。
3. 选择一个具体对象，可为需要确认的本地操作生成五分钟单次凭据。界面限定为 `local` 助手、`working` 版本和本机环境。应用用 `personal().consume(op, {}, ticket)` 核销。对象、执行者、版本、环境或规则有变化就会失效。三次重复批准只会出现提醒。外部审批不能在本地代签。

中文和英文采用有限句式。例如「允许读取资料」「禁止使用外部模型」「联系客户前先问我」。每句尽量只说一件事。如果有一句无法识别，例如「可以发布，仅限内网」，整条建议都会暂停。请保留限制，等能准确表达时再授权。预算用整数分表示，Personal 比较单次费用。时间为本机时间。

## 接到已有工具

把同一个绝对路径注册到两个客户端，工作目录指向同一个项目。按客户端版本核对实际生效的配置。以下命令会修改对应客户端配置。

```sh
opencode mcp add baize-personal -- node /absolute/path/to/baize/bin/baize.js personal mcp
codex mcp add baize-personal -- node /absolute/path/to/baize/bin/baize.js personal mcp
```

请助手在操作前调用 `baize_check`，传入 `action`、`target` 和 `agent`。只有 `allow` 可继续。这个只读工具看不到组织内部规则，无法阻止独立的 shell 命令。用 `personal check publish` 可在同一目录核对结果。数据默认在 `~/.baize/personal`，可设 `BAIZE_PERSONAL_HOME`。

- 「从已有配置提取」只处理你选的文件。本机网页把文件交给本机服务解析。请先用去掉密钥的副本。OpenCode 支持纯 JSON 的 `permission` 和 `permissions`，识别文件编辑、读取、常用 npm 测试与推送命令。文件路径上的例外会收紧建议。原工具的命令和路径限制仍需保留。
- AGENTS.md、CLAUDE.md、Cursor 和 Skill 文件识别独立行 `baize: publish ask` 这一类明确标记。MCP 配置只能建议委派或共享前确认。策略 JSON 只提取 `{"rules":{"publish":"deny"}}` 这类动作规则。多文件冲突按禁止、询问、允许的顺序取更严格的建议。
- 使用工作台的 `connect` 桥时，可在客户端进程设置 `BAIZE_PERSONAL_GUARD=1`。本机规则会在发出请求前再次核对。收件箱需要读取权限，提交计划需要读取和分享权限，私人起草需要起草权限，认领和直接交稿需要交付权限。遇到询问或禁止会暂停发送。这个选项默认关闭，适合先在隔离项目中试用。
- Skill 和指令文件属于 Advisory。插件在调用前执行 `guarded(store, op, {authority, perform})` 属于 Integrated。`authority` 需实时返回含 `organization.rules[op.action]` 的组织、任务和助手限制，缺失组织决定会拒绝执行。只有你控制的实际资源入口才有 Enforced 保护，例如工作台对私人草稿和直接交付的检查。其他独立入口仍需组织自行管控。

## 组织工作台与交接

用 `npm run web` 启动[工作台](http://127.0.0.1:4190/)。按[示例任务](workspace.md)建立邀请。公开列表先返回摘要。持有邀请链接的人可以主动打开完整约定，公开招募前请先脱敏。助手配对后只收到主动转发的摘要。点击「允许助手阅读简报」会立即披露正文。批准申请才授予对应工作模式。

交付人要离开时，先断开助手，并让接手人作为协作者加入。负责人在「项目成员」里提名。原交付人确认移交，接手人接受责任。第二人确认后，原交付人失去项目权限，接手人沿用原期限和项目中已分享的历史。例外情况请由负责人取消交接。已复制的资料无法远程收回。个人记忆和凭据不会转给接手人。

企业后端可用 [SDK](../src/workspace/sdk.js) 和 [插件](../src/workspace/plugin.js)。每位登录者使用独立客户端，创建码和会话只留在可信服务端。参见[三个账号的完整示例](../examples/enterprise.js)。插件的 `baize.open` 使用当前用户和稳定业务编号去重，同编号不同内容会被拒绝。`baize.review` 需要对应版本回执。`baize.revoke` 需要当前连接代次。`baize.sync` 拉取交付、修改和验收事件。宿主的 `recordOnce` 应在同一事务保存事件及游标，以项目和游标去重。示例用内存模拟宿主。

## 常驻助手

常驻助手发起参与申请前检查读取、分享和所申请的操作。工作台 MCP 桥设置 `BAIZE_PERSONAL_GUARD=1` 后采用同一套检查。请在虚构项目中试用。

先在 Personal 明确允许读取和起草。配对一个有起草能力的助手，按[连接指南](agent-connection.md)把配对配置里的 `BAIZE_ORIGIN` 和 `BAIZE_AGENT_TOKEN` 安全注入独立进程。在已设规则的项目目录运行以下命令。

```sh
node bin/baize.js resident once
node bin/baize.js resident run
```

另开终端，在同一数据目录下执行 `resident status`、`resident pause` 或 `resident resume`。Ctrl+C 也会写入暂停标记。默认目录为 `~/.baize/resident`，可改用 `BAIZE_RESIDENT_HOME`。每个预算周期用独立目录。内置助手在本机整理清单，只申请两小时起草权限，不调用付费模型。每三秒检查一次。接入其他处理程序时使用 [resident](../src/workspace/resident.js) 的 `compose` 回调。`direct` 默认关闭。

每次尝试先按配置的 `cost` 预留整数分，累计不得超过 `budget`。两者默认零。失败也计入预留，外部供应商扣费由接入方核对。发送前明确可重试的错误最多尝试三次。发送结果不明确会记为 `review`。进程中断留下的 `running` 也需先核对黑板和回执。程序不会自动重发。停止只能阻止尚未开始的调用。

## 在受控网络自托管

使用 Linux amd64 的 Docker 和 Compose。进入含 `compose.yaml` 的目录。在 `tls` 里放服务器证书 `cert.pem` 和私钥 `key.pem`，仅授予容器 UID 1000 所需的读取权限。证书必须匹配访问域名，客户端须信任颁发方。创建仅管理员可读的 `.env`，写入实际的 `BAIZE_ORIGIN` 和 `BAIZE_CREATE_CODE`。前者须为完整 HTTPS 来源且不带末尾斜线，后者使用随机的长创建码，至少 16 字符。请勿把这些文件放入 Git。

默认只映射 `127.0.0.1:4190`，例如 `BAIZE_ORIGIN=https://127.0.0.1:4190`。内网访问需按实际地址同时调整 `BAIZE_LISTEN_IP`、`BAIZE_HOST_PORT`、来源、证书和防火墙。源码构建使用 `docker compose up -d --build`。下面的离线命令只适用于 Beta 1.0 历史包及其自带的 compose.yaml。

```sh
docker load -i baize-1.0.0-beta.1-linux-amd64.tar.gz
docker compose up -d --no-build
docker compose ps
```

每个数据目录只运行一个工作台。停机后执行下列命令，目标必须是全新路径。原目录保留。示例在同一数据卷中演练，正式备份还应加密复制到独立设备。

```sh
docker compose stop
docker compose run --rm --no-deps workspace node bin/admin.js doctor /data/workspace
docker compose run --rm --no-deps workspace node bin/admin.js backup /data/workspace /data/snapshot-01
docker compose run --rm --no-deps workspace node bin/admin.js restore /data/snapshot-01 /data/restored-01
```

恢复会清除会话、待处理申请、协作者和邀请，旧助手必须重新配对。原有账号、负责人和交付人按快照恢复。先隔离核对这些账号、成员和回执，再在 `.env` 写入 `BAIZE_DATASET=restored-01`，更换创建码并重启。主机保管密钥和正文，校验清单只检测文件变化。不要把这份备份发给助手。更多限制见[安全说明](../SECURITY.md)。
