import { createServer } from 'node:http'
import { createServer as secureServer } from 'node:https'
import { sessionSeconds } from './accounts.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { card, rpc } from './a2a.js'
import { openStore, Problem } from './store.js'

const files = new Map([
  ['/', ['team.html', 'text/html']],
  ['/team.js', ['team.js', 'text/javascript']],
  ['/team.css', ['team.css', 'text/css']],
  ['/legacy', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
  ['/mark.svg', ['mark.svg', 'image/svg+xml']]
])

async function json(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json')
    throw new Problem('需要 JSON 请求。', 415)
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    size += chunk.length
    if (size > 64000) throw new Problem('内容过长。', 413)
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Problem('无法读取请求。', 400)
  }
}

export async function listen({
  root,
  trialSession,
  port = 4190,
  origin,
  createCode,
  tls,
  bind = '127.0.0.1'
} = {}) {
  if (
    origin &&
    (new URL(origin).origin !== origin ||
      !origin.startsWith('https://') ||
      !createCode ||
      createCode.length < 16)
  )
    throw Error('Set an exact HTTPS BAIZE_ORIGIN and a BAIZE_CREATE_CODE of at least 16 characters')
  if ((bind !== '127.0.0.1' && !tls) || (tls && (!origin || !tls.cert || !tls.key)))
    throw Error('Direct network binding requires HTTPS, a certificate and a key')
  if (trialSession && (origin || tls || bind !== '127.0.0.1' || port !== 0))
    throw Error('The exercise requires an isolated loopback port')
  const store = openStore(root)
  const server = tls ? secureServer({ key: tls.key, cert: tls.cert }) : createServer()
  server.on('request', async (req, res) => {
    const base = origin || 'http://127.0.0.1:' + server.address().port
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Baize-Workspace', '1.3.0-beta.1')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'"
    )
    try {
      if (req.headers.host !== new URL(base).host) throw new Problem('Host 不匹配。', 403)
      const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization)?.[1]
      if (req.method === 'GET' && req.url === '/.well-known/agent-card.json')
        return send(200, card(base))
      if (req.method === 'POST' && req.url === '/a2a') {
        if (req.headers.origin && req.headers.origin !== base)
          throw new Problem('Origin 不匹配。', 403)
        try {
          store.hub.authenticate(token)
        } catch (error) {
          if (!(error instanceof Problem)) throw error
          res.setHeader('WWW-Authenticate', 'Bearer')
          return send(401, { error: 'A paired agent credential is required' })
        }
        const input = await json(req)
        return send(200, rpc(store.hub, input, token, req.headers['a2a-version'], Problem))
      }
      if (req.method === 'GET' && files.has(req.url)) {
        const [file, type] = files.get(req.url)
        const data = readFileSync(new URL('./' + file, import.meta.url))
        res.setHeader('Content-Type', type + '; charset=utf-8')
        return res.end(data)
      }
      if (req.method !== 'POST' || !req.url.startsWith('/api/')) throw new Problem('未找到。', 404)
      const action = req.url.slice(5)
      const agent = action.startsWith('agent/') || action.startsWith('native/')
      if (req.headers.origin !== base && !(agent && !req.headers.origin))
        throw new Problem('请在工作区原地址打开。', 403)
      if (
        (action === 'create' || action === 'team/create') &&
        origin &&
        req.headers['x-create-code'] !== createCode
      )
        throw new Problem('请检查创建码。', 403)
      const input = await json(req)
      if (action.startsWith('native/'))
        return send(200, store.hub.run(action.slice(7), input, token))
      const team = action.startsWith('team/')
      let result
      if (team) {
        const op = action.slice(5)
        const cookie = 'baizeBeta1_' + (new URL(base).port || '443')
        const session = req.headers.cookie
          ?.split(/;\s*/)
          .find((s) => s.startsWith(cookie + '='))
          ?.slice(cookie.length + 1)
        const setSession = (value) =>
          res.setHeader(
            'Set-Cookie',
            cookie +
              '=' +
              value +
              '; HttpOnly; Path=/api/team/; SameSite=Strict; Max-Age=' +
              (value ? sessionSeconds : 0) +
              (origin ? '; Secure' : '')
          )
        if (op === 'logout') {
          store.accounts.logout(session)
          setSession('')
          return send(200, { ok: true })
        }
        if (op === 'register' || op === 'login') {
          if (op === 'register' && origin && req.headers['x-create-code'] !== createCode) {
            if (!input?.invitation) throw new Problem('请填写创建码或使用邀请链接注册。', 403)
            store.team('preview', input.invitation)
          }
          const credentials = { ...input }
          delete credentials.invitation
          const fresh = await store.accounts.authenticate(op, credentials, session)
          setSession(fresh)
          return send(200, { user: store.accounts.user(fresh) })
        }
        const user = store.accounts.user(session)
        if (req.headers['x-workspace-user'] && req.headers['x-workspace-user'] !== user?.id)
          throw new Problem('登录已更换，请刷新页面。', 401)
        if (op === 'me') {
          if (trialSession && !user) {
            const guest = store.accounts.user(trialSession)
            if (guest) {
              setSession(trialSession)
              return send(200, { user: guest, hosted: false, trial: true })
            }
          }
          return send(200, { user: user || null, hosted: !!origin, trial: !!trialSession })
        }
        if (!user && op !== 'preview') throw new Problem('请先登录。', 401)
        result = store.team(op, input, user)
      } else result = store.handle(action, input, token)
      if (action === 'connect' || action === 'team/connect' || action === 'team/pair') {
        const paired = action === 'team/pair'
        // Paths on the server have no meaning on a remote guest's machine.
        result.config = {
          mcpServers: {
            baize: {
              command: origin ? 'baize' : process.execPath,
              args: origin
                ? ['connect']
                : [fileURLToPath(new URL('../../bin/baize.js', import.meta.url)), 'connect'],
              env: {
                BAIZE_ORIGIN: base,
                ...(paired ? { BAIZE_PAIRED: '1' } : { BAIZE_ROOM: input.id }),
                BAIZE_AGENT_TOKEN: paired ? result.token : result.key,
                ...(team && !paired ? { BAIZE_AGENT_MODE: input.mode || 'draft' } : {})
              }
            }
          }
        }
        delete result.key
        delete result.token
      }
      send(200, result)
    } catch (error) {
      if (error instanceof Problem) return send(error.status, { error: error.message })
      console.error('Workspace request failed', error.code || error.name)
      send(500, { error: '无法核对工作记录。请检查服务和本地数据，然后重试。' })
    }
  })
  server.once('close', store.close)
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, bind, resolve)
  }).catch((error) => {
    store.close()
    throw error
  })
  return server
}

export async function start() {
  const server = await listen({
    port: Number(process.env.BAIZE_PORT || 4190),
    bind: process.env.BAIZE_BIND,
    tls:
      process.env.BAIZE_TLS_CERT || process.env.BAIZE_TLS_KEY
        ? {
            cert: readFileSync(process.env.BAIZE_TLS_CERT),
            key: readFileSync(process.env.BAIZE_TLS_KEY)
          }
        : undefined,
    origin: process.env.BAIZE_ORIGIN,
    createCode: process.env.BAIZE_CREATE_CODE,
    root: process.env.BAIZE_HOME || join(homedir(), '.baize', 'workspace-beta1')
  })
  console.log(
    'B.A.I.Z.E.  ' + (process.env.BAIZE_ORIGIN || 'http://127.0.0.1:' + server.address().port) + '/'
  )
}
