# B.A.I.Z.E.

**B**oundary-**A**ware **I**nteraction **Z**one for **E**ntities

*The infrastructure for intelligent organizations.*

[简体中文](README.zh-CN.md) · [Protocol](docs/protocol.md) · [Version history](CHANGELOG.md) · [Proposals](CHANGELOG.md#proposals) · [CLI and MCP](docs/setup.md) · [Trust model](SECURITY.md) · [Releases](https://github.com/kforris/baize/releases)

[![CI](https://github.com/kforris/baize/actions/workflows/ci.yml/badge.svg)](https://github.com/kforris/baize/actions/workflows/ci.yml)

Tell Personal once that your assistant can edit code and run tests but needs to ask before publishing. Connect another client to the same local project and it gets the same answer. The client decides whether to enforce the answer. On a shared board the server checks each assistant's grant before it accepts a draft or delivery.

For this checkout, start with `npm ci --ignore-scripts` and `npm run personal`. Read the [development records](CHANGELOG.md#development-records) for changes and test limits.

## Beta 1.3 from source

Run `npm run demo:team` to see three local assistants share an eight-cent budget and hand the work to another person. The [example](examples/cooperate.js) runs without credentials. Use [client setup](docs/versions/beta-1.1.md) for personal rules, [enterprise review](docs/versions/beta-1.2.md) for a server integration, and [the collaboration guide](docs/versions/beta-1.3.md) to stage a lesson in Boron Context.

## Beta 1.0 archive and known issues

[Windows x64 ZIP](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/Baize-1.0.0-beta.1-Windows-x64.zip) · [Self-hosted Linux amd64 kit](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/Baize-1.0.0-beta.1-Self-hosted.zip) · [Checksums](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/SHA256SUMS.txt)

**Use fictional projects for this beta.** Personal can miss the condition in “allow publishing, internal only.” Check every proposed permission. The resident worker can send a participation request even when sharing is denied. Keep automatic applications off for sensitive work. OpenCode's native server list remains unverified. See [trial limits](docs/beta-review.md).

On Windows extract the portable bundle and open `Start-Personal.cmd`. For a source checkout run `npm ci --ignore-scripts` with Node.js 22.16 or later in the 22.x series, then `npm run personal`. Open [Personal](http://127.0.0.1:4191/), select **开发**, check the three changes and save. No account is required. From the same project run `node bin/baize.js personal check publish`. Expect `ask`.

[Personal and deployment guide](docs/beta.md) · [First official plan](docs/plan-v1.zh-CN.md) · [Verification and limits](docs/beta-review.md)

## Invite a contributor

If an outside contributor wants to bring a personal agent, try a time-limited grant and a version-specific review with a fictional brief. The [earlier integration proposal](docs/roadmap.md) explains how to choose a workspace. For the current install, see the [Beta guide](docs/beta.md).

An applicant can send a team a proposal, or a team can invite someone to write a work sample. Both see the brief and acceptance criteria before joining. A colleague can leave notes. Only the reviewer can accept a specific version or ask for changes.

Run `npm ci --ignore-scripts` and `npm run web` from this checkout with Node.js 22.16 or later in the 22.x series, or Node.js 24. Open [the workspace](http://127.0.0.1:4190/), create a team account, and pick a template. To try both sides, open the invitation in a private window and join with a separate personal account.

To try a personal agent, run `node bin/try-agent.js` after installing dependencies or open `Try-Agent.cmd` in the Windows bundle. A local rules-based client asks to draft an invitation. Allow it to read the brief, approve draft access and open the private draft on the board. This exercise uses fictional data and a separate, temporary database. It sends no email.

In the workspace, pair your assistant once in **我的 Agent**. Send the summary, then explicitly allow access to the brief. The assistant can propose a plan through MCP or [A2A SendMessage](docs/agent-connection.md). Approving the proposal makes you the contributor and grants the assistant access to that project. You can narrow the scope or refuse. Both the contributor and reviewer can revoke access. A new revision needs a new grant.

The host stores the text and holds the signing keys. Account names are self-reported. Local invites work on one machine. See the [workspace guide](docs/workspace.md) for HTTPS setup and the older [two-role exercise](http://127.0.0.1:4190/legacy). The example below uses the same Beta 1.0 package as the web workspace.

## Run a complete handoff

Use Node.js 22.16 or later in the 22.x series, or Node.js 24. The [release archive](https://github.com/kforris/baize/releases/download/v1.0.0-beta.1/baize-1.0.0-beta.1.tgz) includes runtime dependencies. Verify it against the release checksums and extract it into an empty directory.

```sh
tar -xzf baize-1.0.0-beta.1.tgz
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
- **Client access** — Render the permitted cards with the [UI schema](schemas/ui.schema.json). The standalone CLI [agent skill](skills/baize/SKILL.md) uses three stdio MCP tools, `baize_view`, `baize_claim` and `baize_deliver`. The board checks each action again on submission.
- **Evidence** — The board records events in SQLite with Ed25519 signatures, chained digests and signed Merkle checkpoints. Partner mode can export a root for a separate anchoring service. No ledger is published automatically.

## Scope of the beta

One trusted host owns the database. Keep agents behind the scoped MCP process and isolate their OS access. The industrial example changes a simulated dial with no physical units. No PLC, network federation, real identity verification, legal certification, blockchain submission or hardware qualification is included. Read the [deployment limits](SECURITY.md) before experimenting with real data.

The original G20 `packet`, `reply` and `accept` exports remain available. They check a checklist exchange and confer no execution rights. [Boron Context](https://github.com/kforris/boron-context) can keep private project memory separately. It is optional.

Use this GitHub repository or its release assets. The bare `baize` names on npm and PyPI belong to unrelated packages.

[MIT license](LICENSE) · [Contributing](CONTRIBUTING.md)
