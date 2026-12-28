#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { createBoard, openBoard, createVault, unlock, tokenSigner } from '../index.js'
import { demo } from '../examples/scenario.js'

function required(name) {
  if (!process.env[name]) throw Error('Set ' + name)
  return process.env[name]
}
function read(path) {
  if (!path) throw Error('Expected a JSON file or - for stdin')
  return JSON.parse(readFileSync(path === '-' ? 0 : path, 'utf8'))
}
function signer() {
  if (process.env.BAIZE_TOKEN_CONFIG) return tokenSigner(read(process.env.BAIZE_TOKEN_CONFIG))
  return unlock(required('BAIZE_VAULT'), required('BAIZE_PASSPHRASE'))
}
const help = `B.A.I.Z.E. 1.3.0-beta.1 | Boundary-Aware Interaction Zone for Entities
  baize setup [opencode|codex] [--apply]  preview or register Personal
  baize personal [show|opencode|template|export|import|check|web|mcp]  local rules without accounts
  baize resident [once|run|pause|resume|status]  paired local draft worker
  baize web                            open a local workspace service
  baize connect                        stdio bridge for one workspace
  baize demo                           offline synthetic scenario
  baize keygen PROFILE.json            create an encrypted BAIZE_VAULT
  baize whoami                         public signing key only
  baize init WORKSPACE.json            create BAIZE_DB, return workspace pin
  baize preview INVITE.json            show the intersection and missing rights
  baize join INVITE.json               sign a narrowed grant
  baize act COMMAND.json [OPERATION]   append a signed action (- for stdin)
  baize view | roster                  UI boundary or owner matching report
  baize history TASK                   local owner audit and handoff record
  baize checkpoint | verify            sign or verify a shift checkpoint
  baize anchor                         partner root only, no external transfer
  baize mcp                            stdio, agent vault only
Set BAIZE_DB and BAIZE_WORKSPACE after initialization. Set BAIZE_CHECKPOINT
to an independent checkpoint file to detect rollback. Use separate credentials
per actor. See README for the simulator and local trust boundaries.`
async function confirm(board, actor, cmd) {
  if (!['approve', 'accept', 'revise', 'simulate', 'adopt', 'settle', 'take'].includes(cmd.type))
    return
  if (!process.stdin.isTTY || !process.stderr.isTTY)
    throw Error('Human action requires an interactive terminal')
  const details =
    cmd.type === 'adopt'
      ? board.roster(actor).suggestions.find((s) => s.id === cmd.suggestion)
      : board.view(actor).cards.find((c) => c.task === cmd.task)
  if (!details) throw Error('Unavailable')
  const terminal = createInterface({ input: process.stdin, output: process.stderr })
  try {
    const answer = await terminal.question(
      JSON.stringify({ workspace: board.workspace, details, cmd }, null, 2) +
        '\nType ' +
        cmd.type +
        ' to sign: '
    )
    if (answer !== cmd.type) throw Error('Cancelled')
  } finally {
    terminal.close()
  }
}
async function main() {
  const [verb, file, operation] = process.argv.slice(2)
  if (!verb || ['help', '--help', '-h'].includes(verb)) return help
  if (verb === 'demo') return demo()
  if (verb === 'resident')
    return (await import('../src/workspace/resident.js')).runResident(process.argv[3])
  if (verb === 'setup')
    return (await import('../src/personal/setup.js')).setup(process.argv.slice(3))
  if (verb === 'personal')
    return (await import('../src/personal/cli.js')).cli(process.argv.slice(3))
  if (verb === 'web') return (await import('../src/workspace/server.js')).start()
  if (verb === 'connect') return (await import('../src/workspace/bridge.js')).connect()
  if (verb === 'keygen')
    return { key: createVault(required('BAIZE_VAULT'), required('BAIZE_PASSPHRASE'), read(file)) }
  if (verb === 'whoami') return { key: signer().key }
  if (verb === 'init') {
    const b = createBoard(required('BAIZE_DB'), signer(), read(file))
    try {
      return b.verify()
    } finally {
      b.close()
    }
  }
  const mark = process.env.BAIZE_CHECKPOINT ? read(process.env.BAIZE_CHECKPOINT) : undefined
  const board = openBoard(required('BAIZE_DB'), required('BAIZE_WORKSPACE'), mark)
  let serving = false
  try {
    switch (verb) {
      case 'view':
        return board.view(signer())
      case 'verify':
        return board.verify(mark)
      case 'checkpoint':
        return board.checkpoint(signer())
      case 'anchor':
        return board.anchor(mark)
      case 'roster':
        return board.roster(signer())
      case 'history':
        return board.history(signer(), file)
      case 'preview':
        return board.preview(signer(), read(file).invitation)
      case 'join':
        return board.join(signer(), read(file).invitation, operation)
      case 'act': {
        const actor = signer(),
          cmd = read(file)
        await confirm(board, actor, cmd)
        return board.act(actor, cmd, operation)
      }
      case 'mcp': {
        const { serve } = await import('../src/mcp.js')
        const actor = signer()
        delete process.env.BAIZE_PASSPHRASE
        const server = await serve(board, actor)
        serving = true
        server.server.onclose = () => {
          actor.close?.()
          board.close()
        }
        return
      }
      default:
        throw Error('Unknown command. Run baize help')
    }
  } finally {
    if (!serving) board.close()
  }
}
try {
  const result = await main()
  if (result !== undefined)
    console.log(typeof result === 'string' ? result : JSON.stringify(result, null, 2))
} catch (error) {
  const message =
    error.name === 'ZodError'
      ? 'Invalid fields. Check the JSON schemas.'
      : error instanceof SyntaxError
        ? 'Invalid JSON'
        : error.message
  console.error('baize: ' + message)
  process.exitCode = 1
}
