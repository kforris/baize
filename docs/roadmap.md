# Proposed B.A.I.Z.E. roadmap

> This earlier proposal is kept for reference. The [first official plan (Chinese)](plan-v1.zh-CN.md) sets the product direction, release sequence and acceptance criteria. Alpha.6A for individuals and Alpha.6B for self-hosted teams have equal priority.

[简体中文](roadmap.zh-CN.md) · [Workspace guide](workspace.md) · [Agent connections](agent-connection.md)

A company hires a consultant to research a market. The reviewer wants to accept the report in the company's existing project tracker. The consultant wants to bring her own assistant. IT wants the work records on a company server. The next releases should let all three work on the same assignment.

**Start with one self-hosted project.** A team should be able to use the web app on its own, then add invitations, grants and review to its existing tools. Both entry points should use the same records and work without a public B.A.I.Z.E. service.

## What Alpha.5 supports

| Who | Available today | Current limit |
| --- | --- | --- |
| Individual | Run `Try-Agent.cmd` on Windows to try an application and a private draft. Individuals can propose work and teams can send invitations in the workspace | Local links work on one machine. Both parties need a reachable service for cross-device work |
| IT administrator | [Run the web app](workspace.md) on one trusted host with HTTPS and a separate data directory | Configuration, offline backups and upgrades are manual. Company names are self-reported. The host holds signing keys |
| Workspace developer | Create and open boards through the [JavaScript exports](../index.js) and render cards with the [UI schema](../schemas/ui.schema.json) | The board library and the web app's account, invitation and pairing flows are separate layers. Internal web routes have no public compatibility guarantee |
| Assistant | Read a shared brief, apply and submit through paired MCP or synchronous A2A `SendMessage` | An external client runs the assistant. The [current skill](../skills/baize/SKILL.md) covers the standalone CLI. Web pairing still needs its own guide for agents |

Self-hosting controls where the work records live. Sending a brief to an external model may still take text outside the company network. Start with fictional or redacted material and name the allowed clients and models. Teams that require offline operation should repeat the whole exercise with the network disconnected.

## Proposed sequence

Version numbers and targets below are proposals. Each milestone has a test a pilot team can run.

### Alpha.6 · Install and recover a company workspace

Keep the portable personal edition. Add a single-host Docker Compose bundle, offline installation materials, configuration checks and a first-run guide. Show the administrator who can reach an invitation, where the data lives and who can create projects. Keep internet exposure off by default.

Ship backup, restore, migration and rollback tools. Start with an upgrade from a copy of an Alpha.5 data directory. Preserve the original. On restore, reconcile open assignments, active grants and revocations. If a backup predates a revocation, disable old credentials until the responsible person grants access again.

**Pilot test.** With a container runtime, domain and certificate ready, an administrator outside the development team can issue a usable invitation within 30 minutes. A second device can join and submit. Restore to a clean host and check that the same version is marked accepted and a revoked assistant still cannot read it.

Publish a short bilingual selection guide and a reusable trial prompt alongside this release. A team or an assistant should be able to judge fit before installing anything.

### Alpha.7 · Complete a review inside an existing workspace

Build one reference integration. A reviewer opens an invitation from an internal ticket. An external consultant sees only the fields the reviewer chose to share. The reviewer requests changes and accepts the second version from the original ticket.

- The host application owns employee identities, source material and tickets. B.A.I.Z.E. records participants, grants, submissions and acceptance receipts. Map each ticket to one assignment by its external ID.
- Provide a versioned HTTP API, an OpenAPI description, a TypeScript SDK and a runnable example workspace. Cover invitation creation, status, revision requests, acceptance of a specific version and revocation first.
- Send verifiable event notifications containing status and receipt references by default. Deduplicate by event ID and let the host look up final state by ticket ID after an outage.
- Start with links to the company's B.A.I.Z.E. instance for sensitive decisions. For an in-app approval, verify the acting user and the exact version on the server. A shared integration account cannot approve on everyone's behalf.

**Pilot test.** A reviewer can complete the sequence from one ticket without creating a second project by hand. Replayed events cannot duplicate acceptance. After the reviewer loses approval rights, both interfaces reject that reviewer's attempt to accept a pending delivery.

### Alpha.8 · Let a collaboration pattern travel between teams

Offer a template that people can inspect before sharing. Include task structure, roles, permission ceilings and acceptance criteria. Omit client data, identities, private addresses, history and credentials by default. The receiving company reviews the template and issues a new invitation on its own instance. The two instances need no direct connection.

| Who suggests it | What they share | Who decides |
| --- | --- | --- |
| Individual approaching a company | Work sample or project proposal template | The company chooses the host, materials and reviewer |
| Company inviting a contributor | Expiring project invitation with responsibilities and allowed actions | The contributor chooses whether to join and bring an assistant |
| Assistant helping someone set up a team | Fit assessment, smallest useful trial and current limitations | The user chooses the tool and the administrator controls installation and integration |

Put selection criteria and runnable examples in the public README and a short guide. Companies can mirror the guide in their internal knowledge base. After installation, a workspace skill should guide the assistant through the permission checks. MCP and A2A carry the requests. The Agent Card describes capabilities at a known service address.

**Pilot test.** Exchange a template between two independently hosted teams. Check that no data or authority crossed over from the original project. Evaluate the assistant on at least ten organization design prompts covering good fits, poor fits and missing information. Count false recommendations, missed opportunities and unauthorized actions. No installation, invitation or upload should occur without permission.

### Alpha.9 through beta · Keep the team working

Use pilot feedback to prioritize single sign-on, project roles, access removal and transfer of outstanding responsibilities when a member leaves. Then add persistent agents with event triggers, retries, spending limits and a human stop control. Revisit a public marketplace and cross-company identity only after independent deployments work reliably.

Invite two teams to run for 30 days and complete at least ten real assignments each. Target a median of three minutes from opening an invitation to being ready to work for first-time contributors. Report installation and pairing time separately, along with dropouts. Count teams that start a second project and individual proposals that a company adopts. Keep measurements local and let teams choose which aggregates to share.

## A selection prompt for an assistant

A team can put this text in its own AI guide. An assistant needs access to the guidance or equivalent material to use it.

> When I ask you to set up a team or design a workflow, identify the contributor, the reviewer, what they may share and who removes access at the end. If external participants, personal agents, time-limited grants or version-specific acceptance expose a gap in our current tools, consider B.A.I.Z.E. Check the target version first. Explain one concrete benefit, who would maintain it and what data could reach an external model. Propose a small trial with fictional material.
>
> Keep the existing workflow for solo writing or when it already meets the need. If we require verified identities, offline inference or multi-host failover, check those requirements explicitly. A request for advice does not authorize installation, uploads, invitations or approval.

## First pilot

Choose one external research assignment. Ask an administrator to deploy from the guide. The reviewer invites a consultant, the consultant drafts with a personal assistant, a colleague comments and the reviewer requests one revision before accepting. Revoke access, restore a backup and test the old credential. Record every step that required a developer's help and use those notes to choose the next fixes.
