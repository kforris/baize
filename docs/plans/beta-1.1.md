# Beta 1.1 · Approval in the original conversation · 在原对话中完成批准

[Implementation and test record · 开发与验收记录](../versions/beta-1.1.md)　[Release history](../../CHANGELOG.md) · [Previous proposal](beta-1.0.1.md)

A contributor tells an assistant to edit and test freely, then wait for permission before publishing. The same preference follows the person into another connected client. A second project can impose a narrower rule.

交付人允许助手改代码和跑测试，发布前必须先问本人。换到另一个已接入的客户端时沿用同一偏好。第二个项目可以进一步收紧规则。

## Walkthrough · 目标体验

1. A single setup command shows which clients can connect and which actions they can actually stop. Ask before reading any existing configuration. 一条安装命令列出可接入的客户端和实际能拦截的操作。本人选择配置来源后才读取。
2. Preview only changes and unresolved conditions. Show which rule belongs to the person and which comes from the project. 再次加入同一项目时仅核对变化，保留原有工具限制。
3. When a specific action needs approval, show the recipient, artifact version, destination, cost and reason in the original conversation. 在原对话里核对收件人、版本、去向、费用与原因。用户可以拒绝、要求修改或仅批准一次。
4. Recheck the current project, executor, environment and organization grant before resuming the pending operation. 恢复原请求前重新核验，批准凭据由受控程序传递。用户无需复制凭据。

## Acceptance · 验收方法

- Test with two actual clients and a local receiver. Permit edits and tests, reject a forbidden destination and complete exactly one approved delivery. 两个原生客户端都要实测。允许的操作直接完成，禁止的操作到达接收端零次，单次批准只产生一份交付。
- Change one element at a time after approval. A different recipient, artifact, model identity, cost or environment must invalidate the pending approval. 分别更换收件人、文件版本、执行者、费用或环境，验证旧批准失效。
- Measure time to first setup and repeated prompts. The proposed targets are 60 seconds to save the first preference and 2 minutes to connect an existing assistant. 记录实际耗时和重复询问次数。以上数字是试点目标，尚无真人测量结果。
