import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, isAbsolute } from 'node:path'
import { execFileSync } from 'node:child_process'
export function stageLesson(project, reviewer, lessonId, { cli, home, key }) {
  const item = project.lesson(reviewer, lessonId)
  if (!isAbsolute(cli) || !isAbsolute(home) || !/^[a-z0-9][a-z0-9._-]{0,39}$/i.test(key))
    throw Error('Choose absolute local paths and a Boron project key')
  const text = `B.A.I.Z.E. ${item.source} v${item.version}. ${item.lesson} Reuse limits: ${item.limits}`
  const dir = mkdtempSync(join(tmpdir(), 'baize-lesson-'))
  try {
    const file = join(dir, 'evidence.json')
    writeFileSync(file, JSON.stringify({ kind: 'evidence', text }), { mode: 0o600, flag: 'wx' })
    const run = (...args) =>
      JSON.parse(
        execFileSync(process.execPath, [cli, 'memory', ...args, '--project', key], {
          cwd: dir,
          timeout: 12000,
          windowsHide: true,
          encoding: 'utf8',
          stdio: 'pipe',
          env: {
            SystemRoot: process.env.SystemRoot,
            BORON_MEMORY_HOME: home,
            HOME: dir,
            USERPROFILE: dir,
            TEMP: dir,
            TMP: dir
          }
        })
      )
    let status = 'staged'
    try {
      run('add', '--id', item.id, '--source', 'baize', '--file', file)
    } catch {
      status = 'existing'
    }
    const row = run('inspect').entries.find((e) => e.id === item.id)
    if (
      row?.content?.kind !== 'evidence' ||
      row.content.text !== text ||
      row.source !== 'baize' ||
      row.sourceState !== 'candidate' ||
      row.shared ||
      row.reviewed
    )
      throw Error('Inspect the Boron candidate before retrying')
    return { status, id: item.id, version: row.version, reviewed: false, shared: false }
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}
