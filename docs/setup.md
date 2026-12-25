# Local setup · 本地接入

Use Node 22.16+ or 24. Run the commands at the source root after `npm ci --ignore-scripts`, or inside the extracted release's `package` directory. The latter includes its dependencies. A trusted operator runs the board on a local disk. Never give the model a shell with unrestricted access to that host.

## 1 · 建立两个独立身份

The following example uses PowerShell 7. Use a fresh private directory. For a lab, the operator can run both sessions sequentially. Use separate accounts and vaults for actual participants. Never store a real passphrase in the examples, shell history, MCP JSON or source tree.

```powershell
$lab = Join-Path ([IO.Path]::GetTempPath()) ("baize-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $lab | Out-Null
$env:BAIZE_DB = Join-Path $lab 'work.db'
$env:BAIZE_VAULT = Join-Path $lab 'owner.vault'
$env:BAIZE_PASSPHRASE = Read-Host 'Owner passphrase, at least 16 characters' -MaskInput
$owner = node bin/baize.js keygen examples/owner.json | ConvertFrom-Json
$workspace = node bin/baize.js init examples/workspace.json | ConvertFrom-Json
$env:BAIZE_WORKSPACE = $workspace.workspace
$env:BAIZE_VAULT = Join-Path $lab 'agent.vault'
$env:BAIZE_PASSPHRASE = Read-Host 'Separate agent passphrase' -MaskInput
$agent = node bin/baize.js keygen examples/agent.json | ConvertFrom-Json
```

Keep the workspace pin independently. It commits to the genesis signing key and a fresh nonce. Transfer the agent public key through a trusted channel. Verify the requested role with the person responsible for enrollment.

## 2 · 邀请与交集

```powershell
$env:BAIZE_VAULT = Join-Path $lab 'owner.vault'
$env:BAIZE_PASSPHRASE = Read-Host 'Owner passphrase' -MaskInput
$invite = @{
  type='invite'
  role='agent'
  key=$agent.key
  skills=@('inspection','reporting')
  share=@('digest','simulation')
  actions=@('claim','deliver','suggest')
  expires=[DateTimeOffset]::UtcNow.AddHours(1).ToUnixTimeMilliseconds()
}
$invite | ConvertTo-Json | node bin/baize.js act - invite-one | Set-Content -Encoding utf8NoBOM (Join-Path $lab 'invite.json')
$work = @{
  type='task'
  task='trial'
  owner=$owner.key
  skill='inspection'
  criterion='independent-review'
  kind='report'
  due=[DateTimeOffset]::UtcNow.AddHours(1).ToUnixTimeMilliseconds()
  depends=@()
}
$work | ConvertTo-Json | node bin/baize.js act - create-one
$env:BAIZE_VAULT = Join-Path $lab 'agent.vault'
$env:BAIZE_PASSPHRASE = Read-Host 'Agent passphrase' -MaskInput
node bin/baize.js preview (Join-Path $lab 'invite.json')
```

Check that `missing.skills` contains `reporting`. The narrower agent profile offers only inspection. Inspect the invite before joining. A `baize://join/…` value carries a signed offer for one key. It is a data URI for this client, with no network rendezvous or bearer access.

## 3 · 认领、交付与验收

```powershell
node bin/baize.js join (Join-Path $lab 'invite.json')
node bin/baize.js view
$claim = @{type='claim';task='trial'} | ConvertTo-Json | node bin/baize.js act - claim-trial | ConvertFrom-Json
$example = node --input-type=module -e "import {sha256} from './index.js'; console.log(sha256('fictional-evidence'))"
$delivery = @{type='deliver';task='trial';claim=$claim.id;evidence=$example} | ConvertTo-Json | node bin/baize.js act - deliver-trial | ConvertFrom-Json
$env:BAIZE_VAULT = Join-Path $lab 'owner.vault'
$env:BAIZE_PASSPHRASE = Read-Host 'Owner passphrase' -MaskInput
@{type='accept';task='trial';receipt=$delivery.id} | ConvertTo-Json | Set-Content -Encoding utf8NoBOM (Join-Path $lab 'accept.json')
node bin/baize.js act (Join-Path $lab 'accept.json') accept-trial
node bin/baize.js history trial
```

Review the evidence privately before typing `accept` at the terminal. The card still shows an open obligation. Only its current owner can record `settle` with separate evidence. Keep retry IDs stable per action. For a programmatic walk-through of a human gate, see [scenario.js](../examples/scenario.js).

## 4 · 撤权和班次凭证

```powershell
@{type='revoke';key=$agent.key} | ConvertTo-Json | node bin/baize.js act - revoke-one
node bin/baize.js checkpoint | Set-Content -Encoding utf8NoBOM (Join-Path $lab 'shift.json')
$env:BAIZE_CHECKPOINT = Join-Path $lab 'shift.json'
node bin/baize.js verify
Remove-Item Env:BAIZE_PASSPHRASE
```

Move an authenticated copy of the checkpoint and workspace pin to a separate trusted medium. On the next shift set `BAIZE_CHECKPOINT` to that independent copy before opening the board. The local operator controls recovery. There is no background upload or automatic trust reset.

## 5 · MCP and agent skill

Use the [MCP example](../examples/mcp.json) with absolute paths. Configure the host to supply the dedicated agent's passphrase through its secret manager to the stdio child as `BAIZE_PASSPHRASE`. The example deliberately omits the secret. Set the workspace pin and use a currently enrolled agent. After step 4 the old grant is revoked, so use this integration before revocation or enroll again.

Start `node bin/baize.js mcp` via the client. The host must restrict other file and process tools. In a shared environment use a trusted launcher, separate OS privileges and a protected credential provider. The MCP protocol cannot isolate another unrestricted shell running as the same user.

| Tool | Input |
| --- | --- |
| `baize_view` | Empty object |
| `baize_claim` | `task`, `operation` |
| `baize_deliver` | `task`, `operation`, `claim` (claim receipt ID), `evidence` and, for simulation, `proposal` |

Install [SKILL.md](../skills/baize/SKILL.md) in your host's supported skill directory. It explains how to render the board, handle retries and defer human decisions.

## 6 · Optional token signer

Use `BAIZE_TOKEN_CONFIG` **only** for a trusted local JSON file provisioned by an operator. This takes precedence over a software vault. It contains the enrolled Ed25519 public `key`, validated `profile`, absolute paths `program` (OpenSC pkcs11-tool) and `modulePath` (vendor PKCS#11 library), and a hex `objectId`. Never accept these paths from a board, invite, model or downloaded example.

The reference adapter invokes the tool with the EDDSA mechanism and a binary signing payload on stdin. It expects protected authentication at the device, no PIN in arguments and a 64-byte raw signature on stdout. The returned signature is checked against the enrolled key. Each call opens a new process, including a read challenge for views. Missing or incompatible hardware fails closed. Do not use a reader that consumes the message stream for its PIN. Card presence, a trusted display and hardware attestation must be validated on the target station. No actual reader or token was qualified for this release.
