# B.A.I.Z.E. v1 data formats · alpha

The [schemas](../schemas) are generated from [strict Zod objects](../src/schema.js). Use `npm run schemas` after a format change. Structural validation is only the first step. The board checks identity, version, order, authority, scope and timing when applying events. No protocol field grants permission to run an external action.

## Personal and workspace boundaries

The local [profile](../schemas/personal.schema.json) includes a role, skills, actions, disclosure classes and optional local notes. The [workspace](../schemas/workspace.schema.json) sets a goal, allowed scopes, internal or partner mode, simulator limits and a review lifetime. The creator is the trusted human owner. Use separate keys for separate roles and workspaces.

The owner signs an invitation naming the intended public key and role. The recipient previews the overlap. Joining signs only the selected subset. The common scope cannot expand through `narrow`. A replacement invitation supersedes the previous one. Removing a participant expires their access without silently cancelling their duties. Each accepted grant has its own event ID. New grants cannot revive previous claims or approvals.

## Blackboard commands

All timestamps are UTC Unix milliseconds. Use a unique operation label per intent within a workspace. Retry the same command with the same ID to read the original receipt. Another key or changed content conflicts. A reused invitation cannot enroll a second member. After a lost join response, inspect the current view before asking for another invitation.

| Command | Required authority and effect |
| --- | --- |
| init, invite, revoke | Owner creates a board and manages role-bound public keys. Verify identity out of band. |
| join, narrow, leave | Holder of the matching signing key accepts, reduces or revokes their own grant. |
| task | Owner specifies an obligation owner, due time, skill, acceptance criterion, optional target and earlier dependencies. |
| claim | Eligible member with delivery rights. All dependencies must be accepted. |
| deliver | Current claimant supplies the claim receipt ID and an evidence digest. Reopening invalidates the old claim even for the same signing key. A report gets a receipt. A simulator proposal enters a human gate. |
| approve, reject | Independent human reviewer signs a binding or returns the work with a reason. |
| reopen | Owner invalidates a claim or pending approval. Earlier attempts remain auditable. |
| simulate | Human with simulator rights submits the approval ID. The asset exists only inside the board. |
| accept | Independent human checks the receipt ID against the delivery. |
| revise | A workspace owner with independent acceptance rights returns a delivered report. The command binds the current receipt and a feedback digest. The report reopens with no active claim. |
| transfer, take | Current owner or workspace owner offers responsibility. A named, eligible successor signs the offer ID. |
| settle | Responsible human supplies follow-up evidence for an accepted task. |
| suggest, adopt | A participant suggests a method digest from an accepted case. Separate owner approval affects only future tasks for that skill. |

See [command schema](../schemas/command.schema.json) for the exact fields. There is no free-form document upload. Scope labels, criteria, goals and reason codes must be reviewed for disclosure. Hash evidence with fresh random salt kept together with the original off-board. A digest cannot establish whether the underlying work is true or useful.

## Local interface contract

Alpha.3 readers replay existing v1 logs. Older readers reject the new `revise` event and action. Upgrade readers before using it. The signed log retains each report and its feedback digests. A later delivery has its own receipt. Only that receipt can be accepted. The [web workspace](workspace.md) stores text and salts separately on its trusted host.

The [UI boundary](../schemas/ui.schema.json) returns the workspace pin, current sequence, viewer, goal and visible cards. A target restricts ordinary visibility to that member. The owner, responsible party, offered successor and relevant reviewers may also see the task. Disclosure classes gate evidence digests and simulator details. Dependencies inaccessible to the viewer are omitted. The board still checks them before claim.

Use the latest `actions` as rendering hints. A card may change while displayed. Show stale or out-of-range proposals as blocked. Submit decisions through a trusted human interface. Never let a generated view supply executable code or approve by default. The CLI shows current evidence and requires an interactive confirmation for high-impact decisions. Hosts using the library must provide their own confirmation ceremony.

## Commit and replay

The owner pins the genesis identity using a random workspace nonce and the owner's public key. The signed [event](../schemas/event.schema.json) includes the workspace, sequence, previous event digest, fresh nonce, signing key, operation, time and command. The body is encoded as UTF-8 JSON with recursively sorted object keys, preserved array order and safe integer numbers. Domain-separated signatures use Ed25519. The event ID is the SHA-256 digest of the canonical signed event.

Each connection replays the log and validates signatures and transitions. Signing happens before acquiring the SQLite write lock. Within a short `BEGIN IMMEDIATE` transaction the writer rejects a changed head, checks current time and authorizations, then appends the event. A competing writer must reread before trying again. The event is the complete simulator effect. External transactions require separate target-side verification, idempotency and reconciliation.

A proposal's binding covers the signed delivery ID, worker grant, simulated state revision, workspace policy and deadline. Approval records the reviewer's grant and signs the binding. The simulator checks the exact approval ID, current asset revision, value, step and absolute range, live worker and reviewer grants, operator scope and timeout. No equipment interface exists.

## Checkpoints and off-board exchange

A detached [checkpoint](../schemas/checkpoint.schema.json) signs the workspace, entry count, head and Merkle root. Leaves and parents use different prefixes. Odd nodes are carried forward unchanged. Verify the signed prefix against an independently retained checkpoint. A later valid suffix is permitted. Use `history TASK` for an owner-only local report, including grant changes and superseded attempts. Filtered reports cannot replace full-log verification.

Internal workspaces reject `anchor`. Partner workspaces require a verified checkpoint and emit only `{root}`. The API has no blockchain credentials or public submission channel. Off-board `mailbox()` and `encryptFor(recipientKey, bytes, context)` use ephemeral X25519, HKDF-SHA-256 and AES-256-GCM. Use an authenticated recipient key and a unique context tied to the workspace and intended operation. This helper does not verify sender identity or deliver files. Retain and authenticate evidence separately.

## References

- [Node.js crypto](https://nodejs.org/api/crypto.html) and [SQLite](https://nodejs.org/api/sqlite.html)
- [Model Context Protocol TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk)
- [Blackboard architecture and knowledge sources](https://mas.cs.umass.edu/Documents/Erman_Hearsay80.pdf)
