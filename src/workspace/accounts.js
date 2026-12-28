import { scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { z } from 'zod'
import { nonce, sha256 } from '../identity.js'

const derive = promisify(scrypt)
export const sessionSeconds = 7 * 86400
const login = z.strictObject({
  login: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_.-]{3,48}$/),
  password: z.string().min(10).max(160)
})
const register = login.extend({
  name: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .regex(/^[^\p{C}]+$/u),
  kind: z.enum(['personal', 'company'])
})

export function openAccounts(db, Problem) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, salt TEXT NOT NULL, verifier BLOB NOT NULL) STRICT;' +
      'CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id), expires INTEGER NOT NULL) STRICT'
  )
  const failures = new Map()
  let busy = 0
  function user(token) {
    return (
      token &&
      db
        .prepare(
          'SELECT u.id, u.name, u.kind, u.login FROM sessions s JOIN users u ON s.user=u.id WHERE s.id=? AND s.expires>?'
        )
        .get(sha256(token), Date.now())
    )
  }
  function logout(token) {
    if (token) db.prepare('DELETE FROM sessions WHERE id=?').run(sha256(token))
  }
  async function authenticate(action, body, old) {
    const signup = action === 'register'
    const { success, data } = (signup ? register : login).safeParse(body)
    if (!success) throw new Problem('请填写显示名称、3–48 位英文账号和至少 10 位密码。', 400)
    const now = Date.now()
    for (const [k, v] of failures) if (v.until <= now) failures.delete(k)
    if (busy >= 4 || failures.size >= 1000 || failures.get(data.login)?.count >= 8)
      throw new Problem('请稍后再试。', 429)
    const existing = db.prepare('SELECT * FROM users WHERE login=?').get(data.login)
    const salt = existing?.salt || nonce()
    let verifier
    busy++
    try {
      verifier = await derive(data.password, salt, 64, {
        N: 32768,
        r: 8,
        p: 1,
        maxmem: 64 * 1024 * 1024
      })
    } finally {
      busy--
    }
    const id = existing?.id || nonce()
    if (signup) {
      if (
        !db
          .prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?)')
          .run(id, data.login, data.name, data.kind, salt, verifier).changes
      )
        throw new Problem('账号已使用，请登录或选用其他账号。')
    } else if (!existing || !timingSafeEqual(existing.verifier, verifier)) {
      const entry = failures.get(data.login) || { until: now + 60000, count: 0 }
      failures.set(data.login, { ...entry, count: entry.count + 1 })
      throw new Problem('账号或密码不正确。', 403)
    }
    failures.delete(data.login)
    const token = nonce()
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(now)
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(
      sha256(token),
      id,
      now + sessionSeconds * 1000
    )
    logout(old)
    return token
  }
  return { user, logout, authenticate }
}
