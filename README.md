# B.A.I.Z.E.

**B**oundary-**A**ware **I**nteraction **Z**one for **E**ntities

*The infrastructure for intelligent organizations.*

[简体中文](README.zh-CN.md) · [Protocol](docs/protocol.md) · [CLI and MCP](docs/setup.md) · [Trust model](SECURITY.md) · [Releases](https://github.com/kforris/baize/releases)

[![CI](https://github.com/kforris/baize/actions/workflows/ci.yml/badge.svg)](https://github.com/kforris/baize/actions/workflows/ci.yml)

B.A.I.Z.E. gives people and AI agents a shared task board on one machine. An agent can claim a task and submit work through MCP. A reviewer signs the proposal, and an operator commits it. If the reviewer loses access before commit, the board rejects the change and keeps the signed record.

The board applies two rules from *Boundary Is the Answer*. Members see only the tasks and actions that both their personal scope and the workspace grant allow. Accepting a delivery leaves any follow-up with its current owner until another person agrees to take it on or the owner settles it.

## Try the workspace on this branch

Use Node.js 22.16 or later in the 22.x series, or Node.js 24. From the root of this checkout, run `npm ci --ignore-scripts` once, then `npm run web`. Open [the local workspace](http://127.0.0.1:4177/) and select **开始双角色练习** to try both sides of a writing assignment in Chinese.

An applicant can propose a work sample. A team can also invite someone to complete a task. Each side sees the materials and acceptance criteria before work starts. The contributor can write the result or connect an MCP agent. The reviewer can return a specific draft with comments and accept the next version.

The host signs for both roles. Local links work on one machine. Read the [workspace guide](docs/workspace.md) before inviting anyone or connecting an agent. The alpha.2 archive below predates the web interface.

## Run a complete handoff

Use Node.js 22.16 or later in the 22.x series, or Node.js 24. The [release archive](https://github.com/kforris/baize/releases/download/v0.1.0-alpha.2/baize-0.1.0-alpha.2.tgz) includes runtime dependencies. Verify it against the release checksums and extract it into an empty directory.

```sh
tar -xzf baize-0.1.0-alpha.2.tgz
node package/bin/baize.js demo
node package/examples/quickstart.js
```

To run from source, install the dependencies in a fresh checkout.

```sh
git clone https://github.com/kforris/baize.git
cd baize
npm ci --ignore-scripts
npm run demo
node examples/quickstart.js
npm run check
```

The demo uses three new signing keys and an in-memory board. It makes no network calls and needs no model account. Some Node versions print a SQLite experimental warning on stderr.

| Step | Board state | Synthetic dial | Follow-up |
| --- | --- | ---: | --- |
| Agent submits a proposal and cannot self-approve | pending | 40 | Open |
| Reviewer signs the bound proposal | approved | 40 | Open |
| Authorized operator advances the simulator | delivered | 42 | Open |
| Reviewer accepts the receipt | accepted | 42 | Open |
| New owner confirms the transfer | accepted | 42 | Open |
| Owner records follow-up evidence | accepted | 42 | Settled |

Watch the dial and the follow-up separately. Approval leaves the dial at 40. Only the operator moves it to 42. The receipt can say `accepted` while the follow-up is still open.

## Bring your own interface

Run this example as an ES module in the repository root. The board returns the actions available to the owner.

```js
import { createBoard, identity } from './index.js'
import { ownerProfile, policy, task } from './examples/scenario.js'

const owner = identity(ownerProfile)
const board = createBoard(':memory:', owner, policy)
try {
  board.act(owner, task(owner), 'open-trial')
  const { cards } = board.view(owner)
  console.log(cards[0].actions) // [ 'claim', 'transfer' ]
} finally {
  board.close()
}
```

- **Personal access** — Members keep their signing keys in encrypted local vaults. They can limit which skills and data they share. Invitations expire, and grants can be narrowed or revoked. Personal notes stay off the board.
- **Task assignment** — Open a task to eligible members or direct it to one person. The board checks dependencies and matches candidates. An independent owner must adopt a method from an accepted case before later tasks can inherit it.
- **Client access** — Render the permitted cards with the [UI schema](schemas/ui.schema.json). The [agent skill](skills/baize/SKILL.md) uses three stdio MCP tools, `baize_view`, `baize_claim` and `baize_deliver`. The board checks each action again on submission.
- **Evidence** — The board records events in SQLite with Ed25519 signatures, chained digests and signed Merkle checkpoints. Partner mode can export a root for a separate anchoring service. No ledger is published automatically.

## Scope of this alpha

One trusted host owns the database. Keep agents behind the scoped MCP process and isolate their OS access. The industrial example changes a simulated dial with no physical units. No PLC, network federation, real identity verification, legal certification, blockchain submission or hardware qualification is included. Read the [deployment limits](SECURITY.md) before experimenting with real data.

The original G20 `packet`, `reply` and `accept` exports remain available. They check a checklist exchange and confer no execution rights. [Boron Context](https://github.com/kforris/boron-context) can keep private project memory separately. It is optional.

Use this GitHub repository or its release assets. The bare `baize` names on npm and PyPI belong to unrelated packages.

[MIT license](LICENSE) · [Contributing](CONTRIBUTING.md)
