function spark(x, y, k = 1, c = '#fff8de') {
  return `<path d="M0-20Q1-1 19 0Q1 1 0 20Q-1 1-19 0Q-1-1 0-20Z" transform="translate(${x} ${y}) scale(${k})" fill="${c}" stroke="#211b18" stroke-width="2.7"/>`
}
function eyes(x, y, k = 1) {
  return `<g fill="#201c16" stroke="none" transform="translate(${x} ${y}) scale(${k})"><ellipse cx="-11" cy="-4" rx="3.5" ry="8"/><ellipse cx="11" cy="-4" rx="3.5" ry="8"/><path d="M-18 7Q-3 29 17 6m-21 0" stroke="#201c16" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`
}
function robot() {
  return `<svg viewBox="0 0 154 146" role="img" aria-label="小墨"><g stroke="#1a191b" stroke-linejoin="round" stroke-linecap="round" stroke-width="3.4">
<path d="M77 42V17"/><circle cx="77" cy="14" r="7" fill="#ff683e"/><rect x="19" y="64" width="116" height="36" rx="12" fill="#252327"/>
<rect x="29" y="35" width="96" height="88" rx="32" fill="#fffcec"/><path d="M30 85q-1 37 40 37h14q40-1 40-37" fill="#ffca46"/>
<rect x="40" y="50" width="74" height="47" rx="19" fill="#29252a"/><g stroke="#fffef3" stroke-width="5"><path d="M63 66v11M92 66v11"/></g><path d="M70 84q7 7 14 0" stroke="#fffef3" stroke-width="2" fill="none"/><path d="M68 112h18"/></g>
${spark(18, 38, 0.53)}${spark(132, 23, 0.7, '#ffdf61')}</svg>`
}
const el = (id) => document.getElementById(id)
const names = {
  personal: '长期偏好',
  project: '当前项目',
  read: '读取资料',
  edit: '改代码',
  test: '运行测试',
  draft: '起草',
  deliver: '交付',
  publish: '公开发布',
  contact: '联系客户',
  spend: '付费',
  share: '分享资料',
  externalModel: '使用外部模型',
  delegate: '委派助手',
  promise: '对外承诺',
  allow: '可直接做',
  ask: '先问我',
  deny: '禁止',
  cents: '单次预算（分）',
  expires: '到期时间',
  default: '尚无规则',
  time: '已过期',
  context: '新增承诺',
  development: '开发',
  marketing: '营销',
  hiring: '招聘',
  research: '研究',
  agents: 'AGENTS.md',
  claude: 'CLAUDE.md',
  skill: 'SKILL.md',
  cursor: 'Cursor Rules',
  mcp: 'MCP JSON',
  opencode: 'OpenCode JSON',
  policy: '策略 JSON'
}
let data,
  scope = 'personal',
  timer
const dialog = document.querySelector('dialog')
const value = (k, v) =>
  v == null ? '未设置' : k === 'expires' ? new Date(v).toLocaleString() : (names[v] ?? v)
function toast(s) {
  el('notice').textContent = s
  clearTimeout(timer)
  timer = setTimeout(() => (el('notice').textContent = ''), 4000)
}
function safe(fn) {
  return async (e) => {
    e?.preventDefault()
    try {
      await fn()
    } catch (err) {
      if (dialog.open) el('body').appendChild(document.createElement('p')).textContent = err.message
      else toast(err.message)
    }
  }
}
async function api(path, body = {}) {
  const r = await fetch('/' + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.error || '无法连接本机服务。')
  return result
}
function modal(title, body, label, fn) {
  el('heading').textContent = title
  el('body').innerHTML = body
  el('ok').textContent = label
  el('dialog').onsubmit = safe(fn)
  if (!dialog.open) dialog.showModal()
}
function change() {
  const { format, personal, project } = data.current
  return structuredClone({ format, personal, project })
}
async function preview(doc, note = '') {
  const revision = data.current.revision
  const diff = await api('preview', { doc, revision })
  const rows = ['personal', 'project'].flatMap((s) => diff[s].map((x) => ({ ...x, s })))
  if (!rows.length) {
    modal('无需更改', note + '<p>这些设置与现有规则相同。</p>', '知道了', () => dialog.close())
    return
  }
  modal(
    '只保存你勾选的改动',
    note +
      rows
        .map(
          ({ s, key, before, after }, i) =>
            `<label class="choice"><input type="checkbox" id="r${i}" ${before == null ? 'checked' : ''}><span>${names[s]} · ${names[key]}</span><b>${value(key, before)} → ${value(key, after)}</b></label>`
        )
        .join('') +
      '<p>替换或删除已有设置需要手动勾选。</p>',
    '确认保存',
    async () => {
      const selected = rows.filter((x, i) => el('r' + i).checked)
      if (!selected.length) throw Error('至少勾选一项。')
      const subset = change()
      for (const { s, key, after } of selected) {
        const out = data.actions.includes(key) ? subset[s].rules : subset[s]
        if (after == null) delete out[key]
        else out[key] = after
      }
      const review =
        selected.length === rows.length
          ? diff.review
          : (await api('preview', { revision, doc: subset })).review
      data = await api('save', { revision, doc: subset, review })
      dialog.close()
      el('text').value = ''
      draw()
      toast(`已保存 ${selected.length} 项改动`)
    }
  )
}
function propose(r, note = '') {
  if (r.requiresClarification)
    return modal(
      '有条件需要你确认',
      '<p>有内容没能完整识别。这句话没有产生任何权限改动。请分开描述动作和限制。涉及特定环境或收件人时，可先设为「先问我」。</p>',
      '返回修改',
      () => {
        dialog.close()
        el('text').focus()
      }
    )
  const d = change()
  Object.assign(d[scope].rules, r.rules)
  const conflict = r.conflicts?.length
    ? `<p>有冲突，采用更严格的建议。${r.conflicts.map((k) => names[k]).join('、')}</p>`
    : ''
  if (!Object.keys(r.rules).length)
    return modal(
      '没有提取到明确规则',
      '<p>试试「允许改代码，禁止使用外部模型，发布前先问我」。也可以直接点选具体操作。</p>',
      '明白了',
      () => dialog.close()
    )
  return preview(
    d,
    note + conflict + (r.skipped ? `<p>已跳过 ${r.skipped} 条无法识别的内容。</p>` : '')
  )
}
function draw() {
  const p = data.current[scope]
  el('result').replaceChildren()
  el('project').textContent = '项目 · ' + data.current.projectName
  for (const s of ['personal', 'project']) el(s).classList.toggle('chosen', s === scope)
  el('listTitle').textContent = names[scope]
  el('guide').textContent =
    scope === 'personal'
      ? '可以从一句话开始，也可以选个模板。'
      : '这里只改当前项目，其他项目继续沿用长期偏好。'
  el('rules').innerHTML = data.actions
    .map(
      (k) =>
        `<div class="rule"><span>${names[k]}</span><button data-rule="${k}" class="${p.rules[k] || ''}">${p.rules[k] ? names[p.rules[k]] : scope === 'project' && data.current.personal.rules[k] ? '沿用 · ' + names[data.current.personal.rules[k]] : '未设置'} ▾</button></div>`
    )
    .join('')
  el('suggestions').textContent = data.suggestions
    .map(
      ({ action, times }) =>
        `${names[action]}在近 30 天里已单次批准 ${times} 次，可点下面的操作复核长期设置。`
    )
    .join(' ')
  el('limits').textContent = [
    '预算与到期时间',
    p.cents != null ? p.cents + ' 分' : '',
    p.expires ? value('expires', p.expires) : ''
  ]
    .filter(Boolean)
    .join(' · ')
}
el('close').onclick = () => dialog.close()
el('art').innerHTML = robot()
for (const s of ['personal', 'project'])
  el(s).onclick = () => {
    scope = s
    draw()
  }
el('parse').onclick = safe(async () =>
  propose(await api('language', { text: el('text').value }))
)
el('source').onclick = () =>
  modal(
    '选择要读取的本地文件',
    `<p>只解析你选中的文件。原文件保持不变。凭据不会写进规则库。</p><select id="kind" aria-label="配置类型">${['opencode', 'agents', 'claude', 'cursor', 'skill', 'mcp', 'policy'].map((k) => `<option value="${k}">${names[k]}</option>`).join('')}</select><label><input type="file" id="files" multiple required></label><p>每次可选多个同类型文件。指令文件支持独立一行的 baize: publish ask 这类标记。MCP 地址只能建议先确认共享。</p>`,
    '查看建议',
    async () => {
      const source = el('kind').value
      const items = await Promise.all(
        [...el('files').files].map(async (f) => {
          if (f.size > 200000) throw Error('请选择小于 200 KB 的文件。')
          return { source, text: await f.text() }
        })
      )
      const r = await api('sources', { scope, items })
      await propose(
        r,
        `<p>${names[source]} · ${items.length} 个文件。${r.changed.length} 项与现有规则不同。</p>`
      )
    }
  )
el('rules').onclick = (e) => {
  const k = e.target.dataset.rule
  if (!k) return
  modal(
    names[scope] + ' · ' + names[k],
    `<select id="decision" aria-label="权限">${['ask', 'allow', 'deny', ''].map((v) => `<option value="${v}" ${v === data.current[scope].rules[k] ? 'selected' : ''}>${names[v] || '清除设置'}</option>`).join('')}</select>`,
    '核对改动',
    () => {
      const d = change(),
        v = el('decision').value
      if (v) d[scope].rules[k] = v
      else delete d[scope].rules[k]
      return preview(d)
    }
  )
}
el('limits').onclick = () => {
  const p = data.current[scope]
  modal(
    '本地限制',
    '<label>单次预算（分）<input type="number" id="cost" min="0" step="1"></label><label>截至本地时间<input type="datetime-local" id="until" step="1"></label><p>留空可移除本层限制。</p>',
    '核对改动',
    () => {
      const d = change()
      for (const [key, id] of [
        ['cents', 'cost'],
        ['expires', 'until']
      ]) {
        const val = el(id).value
        if (!val) delete d[scope][key]
        else d[scope][key] = key === 'cents' ? Number(val) : Date.parse(val)
      }
      return preview(d)
    }
  )
  el('cost').value = p.cents ?? ''
  if (p.expires)
    el('until').value = new Date(p.expires - new Date(p.expires).getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 19)
}
el('export').onclick = safe(async () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(await api('export'), null, 2)], { type: 'application/json' })
  )
  const a = document.createElement('a')
  a.href = url
  a.download = 'baize-personal.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
})
el('import').onclick = () =>
  modal(
    '从另一台设备导入',
    '<p>迁移文件同时包含长期偏好和一个项目的设置。请核对当前项目。</p><input type="file" id="portable" required accept=".json">',
    '核对改动',
    async () => {
      const f = el('portable').files[0]
      if (f.size > 64000) throw Error('文件过大。')
      return preview(JSON.parse(await f.text()))
    }
  )
el('check').onclick = safe(async () => {
  const op = { action: el('action').value, target: el('target').value.trim() || 'current' }
  const r = await api('check', op)
  const part = el('result')
  part.textContent =
    names[r.effect] +
    ' · ' +
    (r.reasons.map((x) => names[x.scope] || x.scope).join('、') || '符合当前规则')
  if (r.effect === 'deny')
    part.append(
      op.action === 'externalModel'
        ? '。可改用已获准的本地模型。'
        : '。请联系规则负责人或缩小操作范围。'
    )
  if (r.effect === 'ask' && op.target !== 'current') {
    const b = part.appendChild(document.createElement('button'))
    b.textContent = '单次批准'
    b.onclick = () => {
      modal(
        '仅限这次操作',
        '<p id="details"></p><p>仅限本项目、local 助手、working 版本和本机环境。五分钟内可由本机接入程序使用一次。</p>',
        '生成一次性凭据',
        async () => {
          const v = await api('approve', { op, fingerprint: r.fingerprint })
          dialog.close()
          part.textContent = '请只交给受信任的本机程序。一次性凭据 ' + v.ticket
        }
      )
      el('details').textContent = names[op.action] + ' · ' + op.target
    }
  }
})
safe(async () => {
  data = await api('state')
  for (const [k, rules] of Object.entries(data.templates)) {
    const b = el('templates').appendChild(document.createElement('button'))
    b.textContent = names[k]
    b.onclick = safe(() => propose({ rules }))
  }
  el('action').innerHTML = data.actions
    .map((k) => `<option value="${k}">${names[k]}</option>`)
    .join('')
  el('action').value = 'publish'
  draw()
})()
