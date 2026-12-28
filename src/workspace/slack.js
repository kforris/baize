import { DatabaseSync } from 'node:sqlite'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { nonce, sha256 } from '../identity.js'
import { digest } from '../schema.js'
export function slackReview({
  file,
  team,
  channel,
  app,
  signingSecret,
  token,
  office,
  transport = fetch
}) {
  if (
    ![team, channel, app, signingSecret, token, file].every(
      (v) => typeof v === 'string' && v.trim()
    )
  )
    throw Error('Slack configuration incomplete')
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS notices(k TEXT PRIMARY KEY,code TEXT UNIQUE,room TEXT,receipt TEXT,status TEXT,ts TEXT);
    CREATE TABLE IF NOT EXISTS clicks(signature TEXT PRIMARY KEY,at INTEGER);`)
  const key = (id, receipt) =>
    sha256(JSON.stringify([app, team, channel, digest.parse(id), digest.parse(receipt)]))
  const status = (id, receipt) =>
    db.prepare('SELECT status FROM notices WHERE k=?').get(key(id, receipt))?.status
  async function notify({ id, receipt, type }) {
    if (type !== 'submitted') throw Error('Expected submitted event')
    const k = key(id, receipt),
      code = nonce()
    if (
      !db
        .prepare(`INSERT OR IGNORE INTO notices VALUES(?,?,?,?,'uncertain',NULL)`)
        .run(k, code, id, receipt).changes
    )
      return status(id, receipt)
    const text = `Review ${id.slice(0, 12)} • receipt ${receipt}. Check the work in B.A.I.Z.E. before accepting.`
    const res = await transport('https://slack.com/api/chat.postMessage', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({
        channel,
        text,
        blocks: [
          {
            type: 'section',
            text: { type: 'plain_text', text },
            accessory: {
              type: 'button',
              text: { type: 'plain_text', text: 'Accept receipt' },
              action_id: 'baize_accept',
              value: code,
              confirm: {
                title: { type: 'plain_text', text: 'Accept this version?' },
                text: { type: 'plain_text', text: receipt },
                confirm: { type: 'plain_text', text: 'Accept' },
                deny: { type: 'plain_text', text: 'Cancel' }
              }
            }
          }
        ]
      })
    })
    const reply = await res.json()
    if (!res.ok || reply.ok !== true || reply.channel !== channel || !reply.ts)
      throw Error('Reconcile Slack notice before retrying')
    db.prepare("UPDATE notices SET status='sent', ts=? WHERE k=?").run(reply.ts, k)
    return 'sent'
  }
  async function receive(raw, headers) {
    const stamp = headers['x-slack-request-timestamp'],
      sig = headers['x-slack-signature']
    const reject = () => {
      throw Error('Invalid Slack action')
    }
    if (
      !Buffer.isBuffer(raw) ||
      raw.length > 131072 ||
      !/^\d{10}$/.test(stamp) ||
      Math.abs(Date.now() / 1000 - Number(stamp)) > 300 ||
      !/^v0=[a-f0-9]{64}$/.test(sig)
    )
      reject()
    const expected =
      'v0=' + createHmac('sha256', signingSecret).update(`v0:${stamp}:`).update(raw).digest('hex')
    if (!timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) reject()
    const p = JSON.parse(new URLSearchParams(raw.toString()).get('payload'))
    const a = p?.actions?.[0]
    if (
      p?.type !== 'block_actions' ||
      p.api_app_id !== app ||
      p.team?.id !== team ||
      p.channel?.id !== channel ||
      !p.user?.id ||
      p.actions?.length !== 1 ||
      a?.action_id !== 'baize_accept'
    )
      reject()
    const row = db.prepare('SELECT * FROM notices WHERE code=?').get(digest.parse(a.value))
    if (!row || row.k !== key(row.room, row.receipt) || !row.ts || p.message?.ts !== row.ts)
      reject()
    db.prepare('DELETE FROM clicks WHERE at<?').run(Date.now() - 610000)
    if (
      !db.prepare('INSERT OR IGNORE INTO clicks VALUES(?,?)').run(sig, Date.now()).changes ||
      row.status === 'accepted'
    )
      return 'duplicate'
    await office.slackReview(team, p.user.id, row.room, row.receipt)
    db.prepare("UPDATE notices SET status='accepted' WHERE k=?").run(row.k)
    return 'accepted'
  }
  return { notify, receive, status, close: () => db.close() }
}
