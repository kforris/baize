import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { personal, templates, transfer, actions } from './core.js'
import { parsePreference } from './language.js'
import { previewSources } from './sources.js'
import { sha256 } from '../identity.js'
export async function startPersonal({
  port = Number(process.env.BAIZE_PERSONAL_PORT || 4191),
  home,
  cwd,
  quiet = false
} = {}) {
  const p = personal({ home, cwd })
  const files = {
    '/': ['index.html', 'text/html'],
    '/app.js': ['app.js', 'text/javascript'],
    '/style.css': ['style.css', 'text/css'],
    '/mark.svg': ['../workspace/mark.svg', 'image/svg+xml']
  }
  const server = createServer(async (req, res) => {
    const base = 'http://127.0.0.1:' + server.address().port
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; frame-ancestors 'none'; form-action 'none'; object-src 'none'; base-uri 'none'"
    )
    const send = (obj, status = 200, type = 'application/json') => {
      res.writeHead(status, { 'Content-Type': type + '; charset=utf-8' })
      res.end(type === 'application/json' ? JSON.stringify(obj) : obj)
    }
    try {
      if (req.headers.host !== new URL(base).host) return send({}, 403)
      if (req.method === 'GET' && Object.hasOwn(files, req.url)) {
        const [f, mime] = files[req.url]
        return send(readFileSync(new URL(f, import.meta.url)), 200, mime)
      }
      if (
        req.method !== 'POST' ||
        req.headers.origin !== base ||
        req.headers['content-type'] !== 'application/json'
      )
        return send({}, 403)
      const chunks = []
      let size = 0
      for await (const c of req) {
        size += c.length
        if (size > 800000) return send({}, 413)
        chunks.push(c)
      }
      const data = JSON.parse(Buffer.concat(chunks).toString())
      const state = () => ({
        current: p.current(),
        suggestions: p.suggestions(),
        templates,
        actions
      })
      switch (req.url) {
        case '/state':
          return send(state())
        case '/language':
          return send(parsePreference(data.text))
        case '/sources':
          return send(previewSources(data.items, p.current()[data.scope].rules))
        case '/export':
          return send(p.portable())
        case '/check':
          return send(p.check(data))
        case '/approve':
          return send(p.approve(data.op, {}, data.fingerprint))
        case '/preview':
        case '/save': {
          const doc = transfer.parse(data.doc),
            diff = p.preview(doc)
          if (diff.revision !== data.revision)
            return send({ error: '规则已在其他窗口变化，请刷新。' }, 409)
          const review = sha256(JSON.stringify([diff.revision, doc]))
          if (req.url === '/preview') return send({ ...diff, review })
          if (data.review !== review) return send({ error: '请重新核对改动。' }, 409)
          p.save(doc, diff.revision)
          return send(state())
        }
        default:
          return send({}, 404)
      }
    } catch {
      return send({ error: '请核对格式、文件大小或授权有效期。' }, 400)
    }
  })
  server.on('close', p.close)
  await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok))
  if (!quiet) console.log('B.A.I.Z.E. Personal  http://127.0.0.1:' + server.address().port + '/')
  return server
}
