import { cooperation } from '../src/workspace/cooperation.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
export async function exerciseTeam(afterReview) {
  const root = mkdtempSync(join(tmpdir(), 'baize-team-'))
  const due = Date.now() + 3600000
  const project = cooperation(join(root, 'team.db'), {
    summary: 'Compare two shipping options',
    reviewer: 'editor',
    owner: 'researcher',
    due,
    budget: 8,
    skills: ['research', 'design']
  })
  try {
    project.post('researcher', 'question', 'Which option arrives first?')
    const grants = { until: due - 30000, rights: ['read', 'write', 'spend', 'delegate'], budget: 4 }
    const agents = [
      ['timeline', 'research'],
      ['layout', 'design']
    ]
    for (const [name, skill] of agents) project.volunteer(name, [skill])
    for (const [, skill] of agents) {
      const [agent] = project.discover(skill)
      project.grant('researcher', agent, { ...grants, skills: [skill] })
    }
    project.volunteer('verify', ['research'])
    project.grant('timeline', 'verify', {
      until: due - 60000,
      rights: ['write', 'spend'],
      skills: ['research'],
      budget: 1
    })
    const tasks = [
      [
        'timeline',
        'research',
        'Compare 2 days and 4 days',
        3,
        () => 'The first option arrives two days sooner.'
      ],
      ['layout', 'design', 'Suggest a compact format', 4, () => 'Use an arrival column in days.'],
      ['verify', 'research', 'Check units', 1, () => 'Both durations count business days.']
    ]
    const registry = new Map(tasks.map(([name, , , , handler]) => [name, handler]))
    await Promise.all(
      tasks.map(([name, skill, instruction, cost]) =>
        project.dispatch(
          name === 'verify' ? 'timeline' : 'researcher',
          { key: 'job-' + name, skill, instruction, cost },
          registry
        )
      )
    )
    project.post('layout', 'disagreement', 'Calendar days and business days differ.')
    project.volunteer('replacement', ['research'])
    project.grant('editor', 'replacement', {
      ...grants,
      skills: ['research'],
      rights: ['read', 'write'],
      budget: 0
    })
    const proposal = project.transfer('editor', 'replacement')
    project.confirm('researcher', proposal)
    project.confirm('replacement', proposal)
    project.revoke('editor', 'researcher')
    const version = project.post(
      'replacement',
      'proposal',
      'Option A saves two business days. Include units in the heading.'
    )
    project.accept('editor', version, 'Units verified against both rows.')
    const lesson = project.approveLesson(
      'editor',
      version,
      'State the time unit in the column heading.',
      'Only when comparing the same working calendar.'
    )
    const migration = await afterReview?.(project, lesson, root)
    const { owner, spent, posts, jobs, accepted } = project.board('editor')
    return { owner, spent, posts: posts.length, jobs: jobs.length, accepted, migration }
  } finally {
    project.close()
    rmSync(root, { recursive: true, force: true, maxRetries: 4 })
  }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  console.log(await exerciseTeam())
