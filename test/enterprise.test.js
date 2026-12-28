import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { listen } from '../src/workspace/server.js'
import { exercise } from '../examples/enterprise.js'
test('embedded enterprise flow with three accounts and a two-sided handover', async (t) => {
  const root = mkdtempSync(join(tmpdir(), 'embed-'))
  const server = await listen({ port: 0, root })
  t.after(async () => {
    await new Promise((r) => server.close(r))
    rmSync(root, { recursive: true, force: true })
  })
  await exercise('http://127.0.0.1:' + server.address().port)
})
