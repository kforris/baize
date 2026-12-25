# B.A.I.Z.E. · 白泽

**B**oundary-**A**ware **I**nteraction **Z**one for **E**ntities

*The infrastructure for intelligent organizations.*

[简体中文](README.zh-CN.md) · [Protocol](docs/protocol.md) · [CLI and MCP](docs/setup.md) · [Trust model](SECURITY.md) · [Releases](https://github.com/kforris/baize/releases)

[![CI](https://github.com/kforris/baize/actions/workflows/ci.yml/badge.svg)](https://github.com/kforris/baize/actions/workflows/ci.yml)

An agent proposes a change. A reviewer signs it. The reviewer loses access before the change runs. **Should the old approval still work?** In baize it fails at commit time. The team can see what happened and who still owes a response.

B.A.I.Z.E. is a headless, offline-first collaboration library for people and their agents. It implements a small part of *Boundary Is the Answer*. Each participant brings a personal scope. The workspace offers a grant. Their intersection determines the shared tasks and actions the participant sees.

## Run a complete handoff

Use Node.js 22.16+ or 24. The [release archive](https://github.com/kforris/baize/releases/download/v0.1.0-alpha.1/baize-0.1.0-alpha.1.tgz) includes runtime dependencies. Verify it against the release checksums and extract it into an empty directory.

```sh
tar -xzf baize-0.1.0-alpha.1.tgz
node package/bin/baize.js demo
```

Or run from source.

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

## Bring your own interface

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

- **Personal boundary** — encrypted local signing vault, skill and disclosure limits, expiring invitations, narrowing and revocation. Personal notes stay out of the board.
- **Workspace boundary** — open or directed tasks, dependency checks, candidate matching, independent review, separate acceptance and explicit obligation transfer. An accepted case can suggest a method digest. An independent owner must adopt it before later tasks inherit it.
- **Local rendering** — [UI schema](schemas/ui.schema.json), [agent skill](skills/baize/SKILL.md) and three stdio MCP tools. Render permitted cards in your own client. Every submitted action is checked again.
- **Evidence** — SQLite event log with Ed25519 signatures, chained digests and signed Merkle checkpoints. Partner mode can export a root for a separate anchoring service. No ledger is published automatically.

## Scope of this alpha

One trusted host owns the database. Keep agents behind the scoped MCP process and isolate their OS access. The industrial example runs a dimensionless simulator only. No PLC, network federation, real identity verification, legal certification, blockchain submission or hardware qualification is included. Read the [deployment limits](SECURITY.md) before experimenting with real data.

The original G20 `packet`, `reply` and `accept` exports remain available. They check a checklist exchange and confer no execution rights. [Boron Context](https://github.com/kforris/boron-context) can keep private project memory separately. It is optional.

Use this GitHub repository or its release assets. The bare `baize` names on npm and PyPI belong to unrelated packages.

[MIT license](LICENSE) · [Contributing](CONTRIBUTING.md)
