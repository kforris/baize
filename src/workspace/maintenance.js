import { DatabaseSync } from 'node:sqlite'
import {
  copyFileSync,
  constants,
  mkdirSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  renameSync,
  existsSync
} from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve, relative, isAbsolute } from 'node:path'
import { nonce } from '../identity.js'
export function exclusive(root) {
  const lock = new DatabaseSync(join(root, 'service.lock'))
  try {
    lock.exec('BEGIN EXCLUSIVE')
    return lock
  } catch {
    lock.close()
    throw Error('Stop the workspace before maintenance.')
  }
}
const pattern =
  /^(?:workspace\.db|host\.key|[a-f0-9]{64}\.(?:(?:agent|owner|worker)\.vault|[a-f0-9]{64}\.db))$/
const hash = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')
function inspect(root) {
  const files = {}
  for (const item of readdirSync(root, { withFileTypes: true })) {
    if (!item.isFile()) throw Error('Only regular workspace files are supported')
    const f = item.name
    if (['manifest.json', 'service.lock', 'service.lock-journal'].includes(f)) continue
    if (!pattern.test(f))
      throw Error('Unexpected file or unclean shutdown. Check the workspace directory. ' + f)
    const path = join(root, f)
    files[f] = hash(path)
    if (f.endsWith('.db')) {
      const sql = new DatabaseSync(path, { readOnly: true })
      try {
        if (sql.prepare('PRAGMA quick_check').get().quick_check !== 'ok')
          throw Error('Database integrity error')
      } finally {
        sql.close()
      }
    }
  }
  if (
    !files['workspace.db'] ||
    !files['host.key'] ||
    !/^[0-9a-f]{64}$/.test(readFileSync(join(root, 'host.key'), 'utf8'))
  )
    throw Error('Missing or invalid workspace')
  const db = new DatabaseSync(join(root, 'workspace.db'), { readOnly: true })
  try {
    for (const { id, data } of db.prepare('SELECT * FROM rooms').all()) {
      const r = JSON.parse(data)
      if (
        r.id !== id ||
        (r.pin &&
          [r.board + '.db', 'agent.vault', 'owner.vault', 'worker.vault'].some(
            (k) => !files[id + '.' + k]
          ))
      )
        throw Error('Incomplete room')
    }
  } finally {
    db.close()
  }
  return files
}
function reset(root) {
  const db = new DatabaseSync(join(root, 'workspace.db'))
  try {
    db.exec(
      `BEGIN IMMEDIATE; DELETE FROM sessions; UPDATE clients SET until=0; UPDATE requests SET closed='restored' WHERE closed IS NULL;`
    )
    for (const row of db.prepare('SELECT * FROM rooms').all()) {
      const r = JSON.parse(row.data)
      r.slot = null
      r.readerSlot = null
      r.listed = false
      r.readers = {}
      delete r.transfer
      if (r.agent) r.agent.until = 0
      if (!r.members) r.keys = {}
      db.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(r), row.id)
    }
    db.exec('COMMIT')
  } finally {
    db.close()
  }
}
export function maintain(op, path, target) {
  const root = resolve(path)
  if (!['doctor', 'backup', 'restore'].includes(op))
    throw Error('doctor ROOT | backup ROOT SNAPSHOT | restore SNAPSHOT NEW_ROOT')
  const lock = op === 'restore' ? null : exclusive(root)
  try {
    const files = inspect(root)
    if (op === 'doctor') return { healthy: true, files: Object.keys(files).length }
    const dst = resolve(target),
      rel = relative(root, dst)
    if (existsSync(dst) || (!isAbsolute(rel) && !rel.startsWith('..')))
      throw Error('Choose a new sibling directory')
    if (op === 'restore') {
      const manifest = JSON.parse(readFileSync(join(root, 'manifest.json'), 'utf8'))
      if (
        manifest.format !== 1 ||
        Object.keys(manifest.files).length !== Object.keys(files).length ||
        Object.keys(files).some((f) => manifest.files[f] !== files[f])
      )
        throw Error('Backup checksum mismatch')
    }
    const stage = dst + '.partial-' + nonce().slice(0, 12)
    mkdirSync(stage, { mode: 0o700 })
    for (const [f, sum] of Object.entries(files)) {
      copyFileSync(join(root, f), join(stage, f), constants.COPYFILE_EXCL)
      if (hash(join(stage, f)) !== sum) throw Error('File changed while copying')
    }
    if (op === 'restore') reset(stage)
    else
      writeFileSync(join(stage, 'manifest.json'), JSON.stringify({ format: 1, files }), {
        mode: 0o600
      })
    inspect(stage)
    renameSync(stage, dst)
    return {
      op,
      files: Object.keys(files).length,
      directory: dst,
      restoredAccess: op === 'restore' ? 'sign in and re-pair' : undefined
    }
  } finally {
    lock?.close()
  }
}
