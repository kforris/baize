import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { openStore, Problem } from './store.js'

const files = new Map([
  ['/', ['index.html', 'text/html']],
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

export async function listen({ root, port = 4177, origin, createCode } = {}) {
  if (
    origin &&
    (new URL(origin).origin !== origin ||
      !origin.startsWith('https://') ||
      !createCode ||
      createCode.length < 16)
  )
    throw Error('Set an exact HTTPS BAIZE_ORIGIN and a BAIZE_CREATE_CODE of at least 16 characters')
  const store = openStore(root)
  const server = createServer(async (req, res) => {
    const base = origin || 'http://127.0.0.1:' + server.address().port
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Baize-Workspace', 'alpha.3')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'"
    )
    try {
      if (req.headers.host !== new URL(base).host) throw new Problem('Host 不匹配。', 403)
      if (req.method === 'GET' && files.has(req.url)) {
        const [file, type] = files.get(req.url)
        const data = readFileSync(new URL('./' + file, import.meta.url))
        res.setHeader('Content-Type', type + '; charset=utf-8')
        return res.end(data)
      }
      if (req.method !== 'POST' || !req.url.startsWith('/api/')) throw new Problem('未找到。', 404)
      const action = req.url.slice(5)
      const agent = action.startsWith('agent/')
      if (req.headers.origin !== base && !(agent && !req.headers.origin))
        throw new Problem('请在工作区原地址打开。', 403)
      if (action === 'create' && origin && req.headers['x-create-code'] !== createCode)
        throw new Problem('请检查创建码。', 403)
      const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization)?.[1]
      const input = await json(req)
      const result = store.handle(action, input, token)
      if (action === 'connect') {
        // Paths on the server have no meaning on a remote guest's machine.
        result.config = {
          mcpServers: {
            baize: {
              command: origin ? 'baize' : process.execPath,
              args: origin
                ? ['connect']
                : [fileURLToPath(new URL('../../bin/baize.js', import.meta.url)), 'connect'],
              env: { BAIZE_ORIGIN: base, BAIZE_ROOM: input.id, BAIZE_AGENT_TOKEN: result.key }
            }
          }
        }
        delete result.key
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
    server.listen(port, '127.0.0.1', resolve)
  }).catch((error) => {
    store.close()
    throw error
  })
  return server
}

export async function start() {
  const server = await listen({
    port: Number(process.env.BAIZE_PORT || 4177),
    origin: process.env.BAIZE_ORIGIN,
    createCode: process.env.BAIZE_CREATE_CODE,
    root: process.env.BAIZE_HOME || join(homedir(), '.baize', 'workspace')
  })
  console.log(
    'B.A.I.Z.E.  ' + (process.env.BAIZE_ORIGIN || 'http://127.0.0.1:' + server.address().port) + '/'
  )
}
