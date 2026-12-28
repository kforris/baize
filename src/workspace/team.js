const q = (id) => document.getElementById(id),
  app = q('app'),
  box = q('box')
const icons = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
  find: 'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0m6 4 2-6 6-2-2 6Z',
  board: 'M3 4h18v16H3zM9 4v16m6-16v16M3 14h6m6-5h6',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  work: 'M3 7h18v13H3zM8 7V4h8v3M3 12q9 4 18 0m-9 0v4',
  plus: 'M5 12h14M12 5v14',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  next: 'm9 5 7 7-7 7',
  ok: 'm4 12 5 5 11-11',
  x: 'm6 6 12 12M6 18 18 6',
  send: 'M4 5h16v14H4zM4 6l8 6 8-6',
  book: 'M6 3h12v18l-6-4-6 4Z',
  up: 'M5 19 19 5M6 5h13v13',
  pen: 'm15 5 4 4M4 20l1-5L17 3a2 2 0 0 1 3 3L9 18Z',
  page: 'M5 3h9l5 5v13H5zM14 3v6h5M9 13h6m-6 4h5',
  clock: 'M2 12a10 10 0 1 0 20 0 10 10 0 0 0-20 0M12 6v6l4 2',
  copy: 'M8 8h12v13H8zM4 16H3V3h12v1',
  check: 'M9 11l3 3 8-9M20 13v7H4V4h10',
  eye: 'M2 12Q12-3 22 12 12 27 2 12m7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  upload: 'M12 17V3m-5 5 5-5 5 5M4 16v5h16v-5',
  refresh: 'M20 11A8 8 0 1 0 18 18M20 5v6h-6'
}
const icon = (name) =>
  `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`
const logo = `<svg viewBox="0 0 40 40" aria-hidden="true"><path fill-rule="evenodd" d="M3 3h21c15 0 15 15 7 17 10 3 8 17-6 17H3zm9 10a4 4 0 1 0 8 0 4 4 0 0 0-8 0zm0 14a4 4 0 1 0 8 0 4 4 0 0 0-8 0zm11-7a4 4 0 1 0 8 0 4 4 0 0 0-8 0z"/></svg>`
const esc = (t) =>
  String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  )
const btn = (a, t, cls = '', x = '') =>
  `<button class="${cls}" data-action="${a}" ${x}>${t}</button>`
const pill = (v, c = 'grey') => `<span class="pill ${c}">${v}</span>`
const kv = (entries) =>
  `<div class="kv">${entries.map(([k, v]) => `<span>${k}</span><b>${esc(v)}</b>`).join('')}</div>`
const title = (t, p, acts = '', large = '') =>
  `<div class="row title"><div><h1 class="${large}">${t}</h1>${p ? `<p>${p}</p>` : ''}</div>${acts}</div>`
const palette = ['#b9e69e', '#cebdff', '#ffb389']
const marks = [
  '<path d="M1 27 12 6l5 8 5-11 10 24Zm11-12-3 6h6Zm10-4-5 11h10Z" fill-rule="evenodd"/>',
  '<circle cx="15" cy="16" r="12"/><circle cx="15" cy="16" r="4" fill="#cebaff"/><path d="M27 3v15" stroke="black" stroke-width="3"/>',
  '<path d="M3 8h20v3c10-2 10 10-2 10-4 9-18 8-18-5Zm20 6v4q9-3 0-4M3 28h22v2H3Z" fill-rule="evenodd"/>'
]
function avatar(i) {
  return `<span class="avatar" style="background:${palette[i]}"><svg viewBox="0 0 32 32">${marks[i]}</svg></span>`
}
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
let artCount = 0
function art(i) {
  const id = 'dots' + ++artCount,
    paper = ['#94d6f8', '#c0a5ff', '#ffc84b'][i]
  const drawings = [
    `<circle cx="289" cy="68" r="41" fill="#ffda4d"/>${eyes(288, 65, 0.92)}
<path d="M-5 94q14-16 34-10 3-20 24-12 19-36 46-2 21-2 23 16h34q7 2 3 8zM303 99q5-10 21-8 3-15 20-10 12-17 33-2 26-4 33 20z" fill="#fff9eb" stroke-width="2.5"/>
<path d="M40 205 178 44q11-14 21 0l29 41 12-12q7-7 17 2l113 137Z" fill="#42825e"/>
<path d="M130 100 178 44q11-14 21 0l30 42-24-4-8 14-12-16-17 19-12-10Z" fill="#fff8e4"/>
<path d="M0 157q150-80 280 34l128 35H-8Z" fill="#7bcc71"/><path d="M55 237q50-89 235-103 69-4 118 26v79Z" fill="#b6e97e"/>
<path d="M215 231q94-33 35-50-57-16 57-47-150 31-82 55 35 13-75 42Z" fill="#fff9da" stroke-width="2.3"/>
${[
  [46, 122, 1.05],
  [79, 145, 0.8],
  [336, 135, 0.75],
  [366, 162, 0.55]
]
  .map(
    ([x, y, k]) =>
      `<path transform="translate(${x} ${y}) scale(${k})" d="M0 67V38m0-48-18 34h8l-14 26h48L10 24h8Z" fill="#18634d"/>`
  )
  .join('')}
${spark(234, 41, 0.65)}${spark(348, 34, 0.55)}`,
    `<path d="M-6 170Q102 40 267 79T405 164V233H-5Z" fill="#ecb5ee" stroke="none"/>
<g transform="translate(186 114) rotate(-10)"><circle r="93" cx="12" cy="7" fill="#222"/><circle r="93" fill="#2a2530"/>
${[81, 74, 67, 60, 53].map((r) => `<circle r="${r}" fill="none" stroke="#65606d" stroke-width="1.3"/>`).join('')}
<circle r="44" fill="#ff7748"/><path d="M-78-38  -47-23M37 41l26 29" stroke="#fff8e9" stroke-width="5"/>
${eyes(0, -1, 1.3)}</g>
<path d="M76 140Q49 6 186 5 316 1 298 134" fill="none" stroke-width="18"/><path d="M76 140Q49 6 186 5 316 1 298 134" fill="none" stroke="#fff4ce" stroke-width="9"/>
<g fill="#ffcf43"><rect x="64" y="87" rx="16" width="41" height="77" transform="rotate(-13 88 121)"/><rect x="270" y="81" rx="16" width="41" height="77" transform="rotate(13 287 121)"/></g>
<path d="M333 102V57l32-7v25M333 57v10l32-7V50Z" stroke-width="5"/><ellipse cx="325" cy="102" rx="9" ry="6" fill="#221b18"/><ellipse cx="357" cy="79" rx="9" ry="6" fill="#221b18"/>
${spark(50, 65, 0.8)}${spark(329, 163, 1.12)}${spark(133, 184, 0.65, '#fff8de')}`,
    `<path d="M-8 180Q104 95 244 177T410 156V238H-8Z" fill="#fa7141"/>
<ellipse cx="202" cy="191" rx="118" ry="17" fill="#28201c"/>
<g transform="rotate(9 194 128)"><path d="M246 82c88-24 99 56-1 63Z" fill="#fef5da"/><path d="M254 99c56-14 62 26-2 30Z" fill="#ffcc49"/>
<path d="M119 73q-1 115 72 115t72-115Z" fill="#fff5da"/><ellipse cx="191" cy="73" rx="72" ry="17" fill="#683526"/><path d="M138 72q43-14 95 0" stroke="#eda471" fill="none"/>
${eyes(187, 125, 1.6)}<path d="M157 50q-13-14 3-26m32 19q-10-16 4-35m26 41q12-12 5-25" fill="none" stroke-width="6"/></g>
<g fill="#773a23"><ellipse cx="316" cy="157" rx="18" ry="28" transform="rotate(46 316 157)"/><path d="M335 139q-28 4-34 35"/><ellipse cx="76" cy="137" rx="16" ry="24" transform="rotate(-38 76 137)"/><path d="M63 119q-3 19 26 36"/></g>${spark(98, 71, 0.95)}${spark(315, 48, 0.78)}${spark(358, 114, 0.54)}`
  ]
  return `<svg class="illustration" viewBox="0 0 400 224" aria-hidden="true"><defs><pattern id="${id}" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".77" fill="#2e1717" opacity=".18"/></pattern></defs><rect width="400" height="225" fill="${paper}"/><g stroke="#211b19" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${drawings[i]}</g><rect width="400" height="225" fill="url(#${id})"/></svg>`
}
const nav = [
  ['home', '工作台'],
  ['find', '找项目'],
  ['board', '项目黑板'],
  ['lock', 'Agent 授权'],
  ['work', '贡献档案']
]
let timer
function toast(s) {
  const el = q('toast')
  el.innerText = s
  clearTimeout(timer)
  timer = setTimeout(() => {
    el.textContent = ''
  }, 2700)
}
function modal(title, body, buttons = '') {
  box.innerHTML = `<div class="row"><h2 id="mTitle">${esc(title)}</h2>${btn('close', icon('x'), 'x', 'aria-label="关闭"')}</div>${body}${buttons ? `<div class="widebtn">${buttons}</div>` : ''}`
  box.setAttribute('aria-labelledby', 'mTitle')
  if (!box.open) box.showModal()
  box.scrollTop = 0
}
function exportText(name, str, html = false) {
  const a = document.createElement('a')
  a.download = 'baize-' + name + (html ? '.html' : '.txt')
  a.href = URL.createObjectURL(
    new Blob(['\ufeff', str], {
      type: html ? 'text/html;charset=UTF-8' : 'text/plain;charset=UTF-8'
    })
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}

const templates = [
  [
    '周末轻徒步路线手册',
    '为第一次徒步的读者写一份周末路线手册。山脚到林地 1.2 公里，林地到观景台 1.6 公里，原路返回。沿途没有补给点。',
    '标明分段里程、往返总距离，给出装备清单。',
    '资料整理'
  ],
  [
    '播客开场白',
    '用 30 秒带听众走进深夜的唱片店。每周六，店主会选一张唱片，让路人听完一面。',
    '交付两个开场版本，各不超过 90 字。',
    '创意写作'
  ],
  [
    '冷萃咖啡新品策划',
    '为桂花冷萃写门店上新提案。无额外添加糖，只做冷饮，首批限周末供应。',
    '给出一个主题、一句标语、两条上新建议。',
    '品牌策划'
  ]
]
const roles = { owner: '负责人', worker: '交付人', reader: '协作者' }
const modes = { read: '仅阅读', draft: '阅读和起草', deliver: '阅读和直接交付' }
const time = (n) =>
  new Date(n).toLocaleString('zh-CN', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  })
const first = (s) => esc(Array.from(s)[0])
const primary = (a, t) => btn(a, t, 'btn dark')
const field = (id, t, extra = '', value = '') =>
  `<label class="field" for="${id}">${t}</label><input required id="${id}" ${extra} value="${esc(value)}">`
const submit = (t) => `<button class="btn dark full" type="submit">${t}</button>`
const cover = ['山野', '唱片', '咖啡']
let user,
  trial,
  hosted,
  room,
  invite,
  preview,
  view,
  rooms = [],
  discover = [],
  filter = 'all',
  theme = 0,
  scope = false,
  period = 7,
  creating = false,
  kind = 'personal',
  selected,
  version = '',
  busy = false,
  refreshing = false,
  epoch = 0
async function api(op, data = {}, code) {
  const res = await fetch('/api/team/' + op, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(code ? { 'X-Create-Code': code } : {}),
      ...(user ? { 'X-Workspace-User': user.id } : {})
    },
    body: JSON.stringify(data)
  })
  const body = await res.json()
  if (!res.ok) {
    if (res.status === 401) {
      location.reload()
    }
    throw Error(body.error || '请重试。')
  }
  return body
}
function heading() {
  q('top').innerHTML =
    `<button data-action="go:home" aria-label="回到工作台" class="brand">${logo}B.A.I.Z.E.</button>` +
    (user
      ? `<nav class="seg" aria-label="工作区">${nav.map(([k, name]) => btn('go:' + k, icon(k) + name, view === k ? 'on' : '', `aria-pressed="${view === k}"`)).join('')}</nav>
 <div class="act">${primary('go:invite', icon('plus') + (user.kind === 'company' ? '发邀请' : '发起提案'))}${btn('profile', first(user.name), 'person', `aria-label="我的账号"`)}</div>`
      : `<div class="act">${pill(hosted ? '团队工作区' : '本机工作区')}${btn(creating ? 'login' : 'register', creating ? '已有账号，登录' : '创建账号', 'btn mini')}</div>`)
}
function ticket(t) {
  return `<article class="ticket"><div class="row"><b style="font:900 17px Arial;letter-spacing:-.9px">B.A.I.Z.E.</b><span class="stamp">INVITATION　/　0${t.theme + 1}</span></div>
 <div class="art">${art(t.theme)}</div><div class="ticketbody"><span class="eyebrow">${esc(t.from)}　×　YOU</span>
 <h2 style="margin-top:9px">${esc(t.title || '等你给任务起个名字')}</h2><p>${esc(t.brief || '填写后，对方会在这里看到交付要求。')}</p>
 <strong class="short">${t.reader ? '查看记录、参与讨论' : `加入后 ${t.days} 天内交付　·　${t.allowAgent ? '可带自己的 Agent' : '仅限本人交稿'}`}</strong></div></article>`
}
function ticketFrom(v) {
  return ticket({
    ...v.terms,
    theme: v.theme,
    from: v.names.owner || v.names.worker,
    reader: v.role === 'reader'
  })
}
function codeField() {
  return hosted
    ? field(
        'code',
        '服务创建码',
        'type="password" autocomplete="off" placeholder="由工作区管理员提供"'
      )
    : ''
}
function welcome() {
  const left = preview
    ? `<div class="sheet invitepreview">${ticketFrom(preview)}</div>`
    : `<div class="welcome"><span class="eyebrow">BRING YOUR OWN AGENT</span><h1>带上你的 Agent，<br>一起开工。</h1><p>约好要交什么、谁来验收，再决定哪些事交给助手。</p><div class="hero-art">${art(0)}</div></div>`
  let prompt = ''
  if (preview) {
    const role = preview.role
    prompt = `<h2>邀请你担任${roles[role]}</h2><h3 class="sp">验收标准</h3><p class="bodytext">${esc(preview.terms.criterion)}</p>${kv(
      [
        ['验收人', preview.names.owner || '由你验收'],
        ['交付人', preview.names.worker || '由你交付'],
        ['邀请有效至', time(preview.expires)]
      ]
    )}
 <div class="note">${role === 'reader' ? '你可以查看全部历史交付和笔记，参与讨论。验收由负责人完成。' : role === 'worker' ? '加入后请按约定交付。若项目允许，你可以按需授权自己的 Agent。' : '加入后由你验收。你可以要求修改，也可以邀请同事参与讨论。'}</div>`
  }
  const signup = creating
  const form = `<form id="entry"><div class="row"><h2>${signup ? '创建工作区账号' : '登录工作区'}</h2>${btn(signup ? 'login' : 'register', signup ? '已有账号' : '注册', 'btn text', 'type="button"')}</div>
 ${
   signup
     ? `<div class="picks sp">${[
         ['personal', '个人'],
         ['company', '企业']
       ]
         .map(([k, label]) =>
           btn(
             'kind:' + k,
             label,
             kind === k ? 'chosen' : '',
             `type="button" aria-pressed="${kind === k}"`
           )
         )
         .join('')}</div>
 ${field('name', kind === 'company' ? '团队名称' : '你的名字', 'maxlength="40" autocomplete="nickname"')}`
     : ''
 }
 ${field('login', '账号', 'autocomplete="username" autocapitalize="none" pattern="[A-Za-z0-9_.\\-]{3,48}" maxlength="48" placeholder="英文、数字或 . _ - ，至少 3 位"')}
 ${field('password', '密码', `type="password" autocomplete="${signup ? 'new' : 'current'}-password" minlength="10" maxlength="160" placeholder="至少 10 位"`)}
 ${signup && !preview ? codeField() : ''}
 ${submit(signup ? '创建账号' + icon('arrow') : '登录' + icon('arrow'))}
 <small class="sp">${preview ? '登录后仍需确认加入。' : hosted ? '账号仅在当前服务有效。' : '账号和工作记录保存在这台电脑上。'}</small></form>`
  return `<div class="grid half welcome-grid">${left}<section class="sheet pad self">${prompt}${user ? `${kv([['当前账号', user.name + ' @' + user.login]])}${preview.role === 'worker' && preview.terms.allowAgent ? available(preview.terms) + btn('pick', icon('lock') + '交给我的 Agent', 'btn full') : ''}<div class="widebtn">${btn('go:home', '返回工作台', 'btn')}${primary('join', '确认加入 ' + icon('arrow'))}</div>` : (prompt ? '<div class="hr"></div>' : '') + form}</section></div>`
}
function jobs(items, empty) {
  return items.length
    ? `<div class="jobs">${items
        .map((t) => {
          const label = {
            open: t.count ? '待修改' : '进行中',
            claimed: '已认领',
            delivered: '待验收',
            accepted: '已验收',
            waiting: t.active ? '等待加入' : '已失效'
          }[t.state]
          return `<button class="job" data-action="board:${t.id}">${avatar(t.theme)}<span><b>${esc(t.terms.title)}</b><small>${esc(t.names[t.role === 'owner' ? 'worker' : 'owner'] || '我的邀请')}　·　${roles[t.role]}</small></span>${pill(label, t.state === 'accepted' ? 'green' : t.state === 'delivered' ? 'orange' : 'blue')}${icon('next')}</button>`
        })
        .join('')}</div>`
    : `<p class="dim sp">${empty}</p>`
}
function activity() {
  const unit = period / 7,
    dates = Array.from({ length: 8 }, (_, i) => {
      const d = new Date()
      d.setHours(0, 0, 0, 0)
      d.setDate(d.getDate() + 1 - (7 - i) * unit)
      return d
    })
  const all = rooms.flatMap((t) => t.activity)
  const nums = dates.slice(0, 7).map((d, i) => all.filter((t) => t >= d && t < dates[i + 1]).length)
  const max = Math.max(1, ...nums)
  return `<section class="sheet pad"><div class="row"><h2>协作动态</h2><select class="select short" id="period" aria-label="统计周期">${[7, 28].map((n) => `<option value="${n}" ${period === n ? 'selected' : ''}>近 ${n} 天</option>`).join('')}</select></div>
 <div class="fl sp"><span class="number" style="font-size:35px">${nums.reduce((a, b) => a + b, 0)}</span><span class="dim">次项目更新</span></div>
 <div class="boardchart">${nums.map((n, i) => `<div class="day ${n === max ? 'high' : ''}"><b>${n}</b><i style="height:${Math.round((n / max) * 66)}%"></i><small>${dates[i].getMonth() + 1}/${dates[i].getDate()}</small></div>`).join('')}</div><span class="dim">${unit === 1 ? '每天' : '每 4 天'}合计 · 包含提交、笔记和验收</span></section>`
}
function dashboard() {
  const pending = rooms.filter((t) => t.state === 'waiting')
  const active = rooms.filter((t) => t.state !== 'waiting')
  const n = active.filter((t) => t.role === 'owner' && t.state === 'delivered').length
  const metrics = [
    ['待我验收', n, '#fa5e3b'],
    ['Agent 授权', rooms.filter((t) => t.connected).length, '#516bff'],
    ['已验收交付', active.filter((t) => t.state === 'accepted').length, '#1bb77c'],
    ['有效邀请', pending.filter((t) => t.active).length, '#ae6ef5']
  ]
  return (
    title(
      '你好，' + esc(user.name),
      n
        ? `有 ${n} 份新交付等你确认。`
        : rooms.length
          ? '从项目黑板继续上次的工作。'
          : '从一张邀请函开始，或选个模板试试。',
      '<div class="fl actions5">' +
        btn(
          'go:assistants',
          icon('lock') +
            '我的 Agent' +
            (requests.some((t) => t.state === 'pending') ? ' · 待确认' : ''),
          'btn'
        ) +
        btn('go:find', '看看新项目' + icon('arrow'), 'btn') +
        '</div>'
    ) +
    `<div class="sheet stats">${metrics.map(([k, count, c]) => `<div class="stat"><span class="label"><span class="dot" style="color:${c}"></span>${k}</span><span class="number">${count}</span></div>`).join('')}</div>` +
    (rooms.length
      ? `<div class="grid two sp"><div class="stack"><section class="sheet pad"><div class="row"><h2>我的项目</h2>${btn('go:board', '进入黑板 ' + icon('up'), 'btn text')}</div>${jobs(active, '对方加入后，你们就能在黑板上共同工作。')}</section>
 <section class="sheet pad"><div class="row"><h2>我的邀请</h2>${btn('go:invite', '新建邀请 ' + icon('plus'), 'btn text')}</div>${jobs(pending, '这里会显示尚未被接受的邀请。')}</section></div>
 <div class="stack">${activity()}<section class="sheet agentbox">${robot()}<h2>我的 Agent</h2><p>每个项目单独授权。你来决定助手能读什么、交什么。</p>${btn('go:lock', '管理权限 ' + icon('up'), 'btn dark mini')}</section></div></div>`
      : starters())
  )
}
function poster(i, name, t, action, cta, tag) {
  return `<article class="poster"><div class="pic">${art(i)}<span class="tag">${tag}</span></div>
 <div class="posterbody"><strong>${esc(name)}</strong><h2>${esc(t.title)}</h2><p>${esc(t.brief || '打开约定，查看本次交付要求。')}</p><div class="row"><b class="short">加入后 ${t.days} 天内交付</b>${btn(action, cta + icon('up'), 'btn mini')}</div></div></article>`
}
function starters() {
  return `<div class="row sp"><h2>从模板开始</h2>${btn('go:invite', '自己写 ' + icon('pen'), 'btn text')}</div><div class="grid three sp">${templates.map(([title, brief, , name], i) => poster(i, name, { title, brief, days: 3 }, 'template:' + i, '用此模板', 'TEMPLATE　0' + (i + 1))).join('')}</div>`
}
function find() {
  const choices = [
    ['all', '全部项目'],
    ['worker', '找人交付'],
    ['owner', '个人提案']
  ]
  const visible = discover.filter((t) => filter === 'all' || filter === t.role)
  return (
    title(
      '找个项目，一起做。',
      '这里只显示当前服务上主动公开的邀请。',
      btn('go:invite', '我也有任务 ' + icon('up'), 'btn line'),
      'big'
    ) +
    `<div class="filters">${choices.map(([k, txt]) => btn('filter:' + k, txt, 'filter ' + (filter === k ? 'on' : ''), `aria-pressed="${filter === k}"`)).join('')}</div>` +
    (visible.length
      ? `<div class="grid three">${visible.map((t) => poster(t.theme, t.names.owner || t.names.worker, t.terms, 'offer:' + t.id, '查看约定', t.role === 'owner' ? 'PROPOSAL' : 'OPEN BRIEF')).join('')}</div>`
      : `<p class="dim">暂时没有符合条件的项目。</p>${starters()}`)
  )
}
function picker() {
  return `<select class="select" aria-label="切换项目" id="choose">${rooms.map((t) => `<option value="${t.id}" ${t.id === room?.id ? 'selected' : ''}>${esc(t.terms.title)}</option>`).join('')}</select>`
}
function inviteForm() {
  const [name = '', brief = '', criterion = ''] = templates[selected] || []
  return (
    title('发起一次合作', '约好交付和验收标准。对方加入后，双方就能在同一块黑板上工作。') +
    `<div class="grid half stretch"><form id="inviteForm" class="inviteform sheet">
 <h2>你想怎么合作？</h2>
 <label class="field" for="role">我的角色</label>
 <select id="role"><option value="owner">发出任务，我来验收</option><option value="worker" ${user.kind === 'personal' ? 'selected' : ''}>提出方案，我来交付</option></select>
 <div class="designs sp">${cover.map((c, i) => btn('style:' + i, art(i), i === theme ? 'picked' : '', `type="button" aria-label="${c}" aria-pressed="${theme === i}"`)).join('')}</div>
 ${field('title', '任务名称', 'maxlength="100" placeholder="例如，播客开场白"', name)}
 <label class="field" for="brief">任务资料与交付要求</label><textarea rows="3" required maxlength="4000" id="brief" placeholder="交付什么？可以使用哪些材料？">${esc(brief)}</textarea>
 <label class="field" for="criterion">验收标准</label><textarea rows="2" required maxlength="1200" id="criterion" placeholder="怎样才算完成？">${esc(criterion)}</textarea>
 <div class="row sp"><label for="days"><b>交付期限</b></label><select id="days" class="select">${[1, 2, 3, 5, 7, 14, 30].map((n) => `<option value="${n}" ${n === 3 ? 'selected' : ''}>加入后 ${n} 天</option>`).join('')}</select></div>
 <div class="permissions"><label><span><b>允许自带 Agent</b><small>由交付人选择权限，双方都能撤销。</small></span><input id="allow" type="checkbox" checked></label>
 </div><div id="bounds"><b>助手需要具备的能力</b><small>不选则不限。能力由使用者声明。</small>${skillInputs('required', selected != null ? [['research', 'writing', 'planning'][+selected]] : [])}${constraints('project', 'deliver', 24, 'draft', 8)}</div>
 <div class="permissions"><label><span><b>在「找项目」中公开</b><small>打开后，本服务所有账号都能看到资料、查看约定并加入。默认仅凭链接加入。</small></span><input id="listed" type="checkbox"></label></div>
 ${codeField()}${submit(icon('send') + '生成邀请函')}</form>
 <div id="preview" class="sheet invitepreview"></div></div>`
  )
}
function invitationData() {
  return {
    role: q('role').value,
    title: q('title').value,
    brief: q('brief').value,
    criterion: q('criterion').value,
    days: +q('days').value,
    allowAgent: q('allow').checked,
    required: q('allow').checked ? checked('required') : [],
    ceiling: limits('project').mode,
    duration: limits('project').hours,
    theme,
    listed: q('listed').checked
  }
}
function updateTicket() {
  const t = invitationData()
  q('preview').innerHTML = ticket({ ...t, from: user.name + ' · ' + roles[t.role] })
}
function shareLink(v, reader = false) {
  const token = reader ? v.readerInvite : v.invite
  if (!token) return ''
  const url = location.origin + '/#invite/' + v.id + '/' + token
  return `<div class="sp"><small>单次有效，${time(reader ? v.readerUntil : v.expires)} 到期。</small>
 <input class="sp" id="url" aria-label="邀请链接" readonly value="${esc(url)}">${!hosted ? '<div class="note">当前地址只能在本机使用。请在另一个浏览器或隐私窗口打开。跨设备协作需要同一个 HTTPS 服务。</div>' : ''}
 ${btn('copy:url', icon('copy') + '复制邀请链接', 'btn dark full')}</div>`
}
function waiting() {
  return (
    title(
      '我的邀请',
      room.invite
        ? room.listed
          ? '已在本服务公开，首位接受邀请的人将加入。'
          : '等待对方确认加入。'
        : '邀请已失效。',
      picker()
    ) +
    `<div class="grid half stretch"><div class="sheet invitepreview">${ticketFrom(room)}</div><section class="sheet pad"><h2>邀请对方${room.role === 'worker' ? '验收' : '交付'}</h2><h3 class="sp">验收标准</h3><p class="bodytext">${esc(room.terms.criterion)}</p>${shareLink(room)}
 <div class="widebtn">${room.invite ? btn('cancel', '撤回邀请', 'btn') : ''}${btn('rotate', room.invite ? '换一个链接' : '重新发出邀请', 'btn')}</div></section></div>`
  )
}
function by(name, role, when) {
  return `<div class="by"><i style="background:${{ owner: '#ffd978', worker: '#ddd2ff', reader: '#b7e5ff' }[role]}">${first(name)}</i>${esc(name)} · ${roles[role]}<span>${when}</span></div>`
}
function board() {
  const t = room,
    owner = t.role === 'owner',
    worker = t.role === 'worker',
    done = t.state === 'accepted'
  const members = [t.names.owner, t.names.worker, ...t.readers.map((r) => r.name)]
  const canSubmit = worker && t.state === 'open' && t.connection?.mode !== 'deliver'
  return (
    title(
      esc(t.terms.title),
      `共享黑板　·　${roles[t.role]}　·　${done ? '已验收' : time(t.due) + ' 前交付'}`,
      !done ? primary('newNote', icon('plus') + '写笔记') : pill('已验收', 'green')
    ) +
    `<div class="boardhead">${picker()}<div class="people">${members
      .slice(0, 3)
      .map(
        (name, i) => `<span class="person" style="background:${palette[i]}">${first(name)}</span>`
      )
      .join(
        ''
      )}${btn('people', members.length + ' 位参与者 ' + icon('next'), 'btn mini')}${btn('go:lock', icon('lock') + (t.connection ? '已授权' : '权限'), 'btn mini')}</div></div>
 <section class="grid three">
 <div class="lane"><div class="row"><h3>共享资料　2</h3><span class="dot" style="color:#929aaa"></span></div>
 <article class="sheet">${by(t.names.owner, 'owner', '验收')}<div class="feature">${art(t.theme)}</div><h2>项目简报</h2><p class="bodytext">${esc(t.terms.brief)}</p></article>
 <article class="sheet"><h3>验收标准</h3><p class="bodytext rule">${esc(t.terms.criterion)}</p>${owner && !done ? btn('people', '邀请同事参与讨论 ' + icon('plus'), 'btn full') : ''}</article></div>
 <div class="lane"><div class="row"><h3>工作笔记　${t.comments.length}</h3><span class="dot" style="color:#3468fb"></span></div>
 ${t.draft ? `<article class="sheet draft"><h3>Agent 私人草稿</h3><p class="dim sp">只有你能看到，${time(t.draft.at)} 更新。</p>${btn('submit', '查看并编辑 ' + icon('pen'), 'btn full')}</article>` : ''}
 ${!done ? btn('newNote', icon('plus') + ' 添加共享笔记', 'btn mini full') : ''}
 ${t.comments
   .slice()
   .reverse()
   .map(
     (n) =>
       `<article class="sheet">${by(n.author, n.role, time(n.at))}<p class="bodytext sp">${esc(n.text)}</p></article>`
   )
   .join('')}
 ${!t.comments.length ? '<p class="dim sp">共享笔记对全部参与者可见。</p>' : ''}</div>
 <div class="lane"><div class="row"><h3>交付与决定　${t.versions.length}</h3><span class="dot" style="color:${done ? '#0eaa68' : '#fa672f'}"></span></div>
 ${
   !done && t.state !== 'delivered'
     ? `<article class="sheet">${by(t.names.worker, 'worker', t.agentWorking ? 'Agent 已认领' : '待交付')}
 ${canSubmit ? btn('submit', t.versions.length ? '提交修改版' : '提交成果 ' + icon('upload'), 'btn dark full') : ''}
 ${canSubmit && t.terms.allowAgent ? btn('brief', icon('copy') + '复制任务给助手', 'btn full') : ''}
 ${worker && t.terms.allowAgent ? btn('go:lock', t.connection ? '管理 Agent 授权' : '带上我的 Agent ' + icon('arrow'), 'btn full') : ''}
 ${worker && t.connection?.mode === 'deliver' ? '<p class="dim sp">直接交付权已交给 Agent。撤销后可改用本人提交。</p>' : ''}</article>`
     : ''
 }
 ${t.versions
   .map(
     (
       v,
       i
     ) => `<article class="sheet">${by(t.names.worker, 'worker', time(v.at))}<h2>第 ${i + 1} 版交付${v.agent ? ' · Agent 代交' : ''}</h2><p class="bodytext">${esc(v.text)}</p>
 ${v.accepted ? `<div class="note green">${esc(t.names.owner)} 于 ${time(v.accepted)} 验收，授权已结束。</div>${t.role !== 'reader' ? btn('go:work', '查看贡献记录 ' + icon('up'), 'btn full') : ''}` : `<div class="note">${v.feedback ? '修改意见　' + esc(v.feedback) : '等待 ' + esc(t.names.owner) + ' 核对交付标准'}</div>${!v.feedback && owner ? btn('review', '核对并验收 ' + icon('arrow'), 'btn dark full') : ''}`}</article>`
   )
   .reverse()
   .join('')}</div></section>`
  )
}
function people() {
  const t = room,
    admin = t.role === 'owner'
  modal(
    '项目成员',
    kv([
      ['负责人', t.names.owner],
      ['交付人', t.names.worker]
    ]) +
      t.readers
        .map(
          (m) =>
            `<div class="row sp"><span>协作者　${esc(m.name)}</span>${admin ? (t.state === 'open' && !t.connection && !t.transfer ? btn('proposeTransfer:' + m.id, '提名接手', 'btn mini') : '') + btn('removeReader:' + m.id, '移除', 'btn mini') : ''}</div>`
        )
        .join('') +
      (t.transfer
        ? `<p class="note">拟由 ${esc(t.transfer.name)} 接手交付和剩余期限。两人都确认之前，原交付人继续负责。交接后，原交付人失去项目访问权。<br>原交付人${t.transfer.released ? '已确认' : '待确认'} · 接手人${t.transfer.accepted ? '已确认' : '待确认'}</p>` +
          ((t.role === 'worker' && !t.transfer.released) ||
          (user.id === t.transfer.member && !t.transfer.accepted)
            ? btn(
                'confirmTransfer:' + t.transfer.id,
                t.role === 'worker' ? '确认移交' : '接受交付责任',
                'btn dark'
              )
            : '') +
          (admin || t.role === 'worker' || user.id === t.transfer.member
            ? btn('cancelTransfer:' + t.transfer.id, '取消交接', 'btn')
            : '')
        : '') +
      (t.handovers || [])
        .map((h) => `<p class="dim">已交接　${esc(h.from)} → ${esc(h.to)}</p>`)
        .join('') +
      (admin && t.state !== 'accepted'
        ? `<div class="hr"></div><h3>邀请同事</h3><p class="dim sp">每条链接限一人加入。对方可以查看历史交付和笔记、参与讨论，不能交稿、授权或验收。</p>${shareLink(t, true)}`
        : ''),
    admin && t.state !== 'accepted'
      ? t.readerInvite
        ? btn('cancelReader', '撤回链接', 'btn')
        : primary('inviteReader', '生成协作链接')
      : ''
  )
}
function auth() {
  const t = room,
    g = t.connection,
    i = t.theme
  const allow = t.terms.allowAgent && t.state === 'open' && t.role === 'worker'
  const cap = t.terms.ceiling || 'deliver'
  const reason =
    t.state === 'accepted'
      ? '项目已验收，所有授权已结束。'
      : !t.terms.allowAgent
        ? '这个项目约定由本人交稿。'
        : t.role !== 'worker'
          ? '由交付人连接自己的助手。'
          : t.state !== 'open'
            ? '等待负责人处理交付。'
            : ''
  return (
    title('Agent 授权', '每份授权只用于一个项目。', picker()) +
    '<div class="row sheet agentstrip"><b>我的 Agent</b><div class="fl">' +
    btn('go:assistants', '管理连接', 'btn mini') +
    (allow && !g ? btn('pick', '使用已配对的助手', 'btn dark mini') : '') +
    '</div></div>' +
    `<div class="grid two"><section class="sheet pad"><div class="row"><h2>${g ? esc(g.label) : '连接你的助手'}</h2>${pill(g ? '授权中' : '尚未授权', g ? 'green' : 'grey')}</div>
 ${
   allow && !g
     ? `<form id="agentForm">${t.terms.required?.length ? '<p class="note">请勾选这位助手具备的能力。项目要求' + showSkills(t.terms.required) + '</p>' + skillInputs('once', []) : ''}${field('label', '助手名称', 'maxlength="40"', '我的 Agent')}
 <div class="hr"></div><h2>允许它做什么？</h2>
 <div class="permissions">${[
   ['eye', '阅读任务资料', '只读这次任务的简报、要求和最近的修改意见。', 'read'],
   ['pen', '起草私人草稿', '可以阅读，草稿先给你看。由你编辑、交稿。', 'draft'],
   ['upload', '提交成果给团队', '可以阅读、认领并直接交稿，跳过你的预览。', 'deliver']
 ]
   .slice(0, modeList.indexOf(cap) + 1)
   .map(
     ([name, k, v, m]) =>
       `<label>${icon(name)}<span><b>${k}</b><small>${v}</small></span><input type="radio" name="mode" value="${m}" ${m === (cap === 'read' ? 'read' : 'draft') ? 'checked' : ''}></label>`
   )
   .join('')}</div>
 <label class="field" for="hours">有效时间</label><select id="hours">${[2, 8, 24]
   .filter((n) => n <= (t.terms.duration || 24))
   .map((n) => `<option value="${n}">${n} 小时</option>`)
   .join('')}</select></form>`
     : `<p class="sp dim">${g ? '授权生效后，助手可通过 MCP 接入本次任务。撤销会清除未提交的私人草稿。' : reason}</p>${btn('go:board', '返回黑板', 'btn full')}`
 }</section>
 <aside class="sheet"><div class="binding">${robot()}<div class="bridge">${icon('lock')}</div><div class="projectMark" style="background:${palette[i]}"><svg viewBox="0 0 32 32" width="60" height="60">${marks[i]}</svg></div></div>
 <div class="pad"><h2>${g ? '当前授权' : '授权预览'}</h2><div id="permissionPreview"></div>
 ${g && t.role !== 'reader' ? btn('revoke', '撤销授权', 'btn full') : allow && !g ? '<button class="btn dark full" form="agentForm">确认授权并获取配置</button>' : ''}</div></aside></div>`
  )
}
function grantFields() {
  return {
    label: q('label').value,
    skills: checked('once'),
    mode: q('agentForm').elements.mode.value,
    hours: +q('hours').value
  }
}
function updatePermission() {
  const g = room.connection || (q('agentForm') ? grantFields() : null)
  q('permissionPreview').innerHTML =
    kv([
      ['项目', room.terms.title],
      ['助手', g?.label || '未连接'],
      ['可以做', g ? modes[g.mode] : '无'],
      ['有效期', g?.until ? time(g.until) : g ? g.hours + ' 小时' : '—']
    ]) +
    `<div class="sp ${g?.mode === 'deliver' ? 'alert' : 'note'}">${g?.mode === 'deliver' ? '助手可以跳过你的预览直接交稿。' : ''}本服务不会授予助手验收或对外发布权。</div>`
}
function credential(results) {
  return `<div class="pass"><div class="row"><b style="font:900 18px Arial;letter-spacing:-.9px">B.A.I.Z.E.</b><span class="stamp">WORK PASS　/　04</span></div>
 <div class="print"><svg viewBox="0 0 200 200"><g stroke="#17161b" stroke-width="3.4">
 <path d="${Array.from({ length: 36 }, (_, i) => {
   const a = (i * Math.PI) / 18,
     r = i % 2 ? 76 : 94
   return (
     (i ? 'L' : 'M') + (100 + Math.cos(a) * r).toFixed(2) + ' ' + (100 + Math.sin(a) * r).toFixed(2)
   )
 }).join('')}Z" fill="#ffda43"/>
 <circle cx="100" cy="100" r="62" fill="#ffda43"/><path d="M56 134Q98 169 144 130" fill="none" stroke-dasharray="3 4"/>
 </g>${eyes(100, 94, 1.8)}</svg></div>
 <div class="eyebrow" style="margin-top:36px">CONTRIBUTOR</div><div class="big">${esc(user.name)}</div><div class="badge">${user.kind === 'company' ? '企业' : '个人'}　/　协作记录</div>
 <div class="perforation"></div>
 <div class="statline"><div><b>${results.length}</b><small>已验收项目</small></div><div><b>${results.filter((r) => r.role === 'worker').length}</b><small>本人交付</small></div><div><b>${results.filter((t) => t.agent).length}</b><small>Agent 代交</small></div></div>
 <div class="row" style="margin-top:25px"><div class="barcode"></div><b class="stamp">B.A.I.Z.E.</b></div></div>`
}

function contributions() {
  return rooms.filter((t) => t.state === 'accepted' && t.role !== 'reader')
}
function portfolio() {
  const results = contributions()
  return (
    title(
      '贡献档案',
      '只收录你交付或验收过的项目。',
      btn('export', icon('download') + ' 导出记录', 'btn dark')
    ) +
    `<div class="grid" style="grid-template-columns:var(--passcols,minmax(360px,1fr) minmax(0,1.5fr))">
 <div class="stack">${credential(results)}<section class="sheet pad"><div class="row"><h2>分享范围</h2>${btn('public', '预览名片 ' + icon('up'), 'btn text')}</div>
 <div class="permissions"><label><span><b>导出项目名称</b><small>默认只保留姓名和贡献统计。</small></span><input type="checkbox" id="scope" ${scope ? 'checked' : ''}></label></div><p class="note">名片不含交付正文、笔记或助手配置。导出的文本仅供个人展示。</p></section></div>
 <section class="sheet pad"><div class="row"><h2>已验收的工作</h2><small>${results.length} 条</small></div>
 ${
   results
     .map(
       (
         r
       ) => `<article class="record">${avatar(r.theme)}<div><div class="row"><b>${esc(r.terms.title)}</b>${pill('✓ 已验收', 'green')}</div><small>${roles[r.role]}　·　${time(r.accepted)}　·　${r.agent ? 'Agent 代交' : '本人交稿'}</small>
 ${btn('board:' + r.id, '看记录 ' + icon('next'), 'btn text')}</div></article>`
     )
     .join('') || '<p class="dim sp">完成第一次合作后，这里会留下记录。</p>'
 }</section></div>`
  )
}
function passText() {
  const results = contributions()
  return (
    `B.A.I.Z.E.  /  ${user.name}\n已验收 ${results.length} 个项目，其中本人负责交付 ${results.filter((t) => t.role === 'worker').length} 个。` +
    (scope
      ? results
          .map(
            (t) =>
              `\n${new Date(t.accepted).toLocaleDateString()}　${roles[t.role]}　${t.terms.title}`
          )
          .join('')
      : '')
  )
}
const skillLabels = {
  writing: '写作',
  research: '资料整理',
  analysis: '数据分析',
  planning: '策划',
  translation: '翻译'
}
const showSkills = (skills) => skills?.map((x) => skillLabels[x]).join('、') || '不限'
const modeList = Object.keys(modes)
const skillInputs = (group, selected = []) =>
  `<div class="skillset">${Object.entries(skillLabels)
    .map(
      ([k, label]) =>
        `<label><input type="checkbox" name="${group}" value="${k}" ${selected.includes(k) ? 'checked' : ''}><span>${label}</span></label>`
    )
    .join('')}</div>`
const checked = (name) =>
  Array.from(document.querySelectorAll(`input[name="${name}"]:checked`), (el) => el.value)
function constraints(id, max = 'deliver', duration = 24, mode = 'draft', hours = 2) {
  return `<div class="caps"><label>权限上限<select id="${id}Mode">${modeList
    .slice(0, modeList.indexOf(max) + 1)
    .map((k) => `<option value="${k}" ${k === mode ? 'selected' : ''}>${modes[k]}</option>`)
    .join('')}</select></label>
 <label>每次最长<select id="${id}Hours">${[2, 8, 24]
   .filter((n) => n <= duration)
   .map((n) => `<option value="${n}" ${n === hours ? 'selected' : ''}>${n} 小时</option>`)
   .join('')}</select></label></div>`
}
const limits = (id) => ({ mode: q(id + 'Mode').value, hours: +q(id + 'Hours').value })
let devices = [],
  requests = [],
  reviewing,
  forwarding = false
function agentCenter() {
  return (
    title('我的 Agent', '连接一次，按项目分别授权。', primary('pair', icon('plus') + '添加助手')) +
    `<div class="grid two"><div class="stack"><section class="sheet pad"><div class="row"><h2>参与申请</h2>${pill(requests.length + ' 项')}</div>
 ${requests.length ? requests.map((r) => `<button class="job" data-action="${r.state === 'active' ? 'board:' + r.room : 'request:' + r.request}">${avatar(r.theme ?? 1)}<span><b>${esc(r.terms.title)}</b><small>${esc(r.label)}　·　${r.grant ? modes[r.grant.mode] : r.proposal ? modes[r.proposal.mode] : showSkills(r.terms.required)}</small></span>${pill(r.state === 'active' ? '已授权' : !r.match.eligible ? '能力不足' : r.proposal ? '待你确认' : '等待助手', r.grant ? 'green' : r.proposal ? 'orange' : 'blue')}${icon('next')}</button>`).join('') : '<p class="dim sp">在项目邀请中点「交给我的 Agent」，助手的申请会出现在这里。</p>'}</section>
 <section class="sheet pad"><h2>已配对的助手</h2>
 ${devices.length ? devices.map((d) => `<div class="device"><div><b>${esc(d.label)}</b><small>${showSkills(d.skills)}　·　${modes[d.mode]}，最长 ${d.hours} 小时</small><small>连接至 ${time(d.until)}</small></div>${btn('unpair:' + d.id, '解除连接', 'btn mini')}</div>`).join('') : '<p class="dim sp">为你常用的助手设置能力和可申请的权限，再把连接配置交给客户端。</p>'}</section></div>
 <aside class="sheet agentbox">${robot()}<h2>每次都由你确认</h2><p>先核对任务要求，再决定是否让助手加入。你随时能撤销授权。</p>${btn('go:find', '去找项目 ' + icon('up'), 'btn dark mini')}</aside></div>`
  )
}
function pair(start = false) {
  forwarding = start
  modal(
    '添加我的 Agent',
    `<form id="pairForm">${field('nickname', '助手名称', 'maxlength="40"', '我的助手')}<div class="field">它擅长什么？</div>${skillInputs('strength', ['writing'])}
 ${constraints('personal')}<p class="note">这些是助手可以申请的最大范围。连接有效 30 天，可随时解除。每个项目仍需单独确认。</p>${submit('生成连接配置')}</form>`
  )
}
async function paired() {
  const skills = checked('strength')
  if (!skills.length) throw Error('至少选择一项能力。')
  const { config } = await api('pair', {
    label: q('nickname').value,
    skills,
    ...limits('personal')
  })
  const secret = config.mcpServers.baize.env.BAIZE_AGENT_TOKEN
  modal(
    '把配置放进助手客户端',
    `<p class="sp">在支持 MCP 的客户端中添加以下配置，重新连接后，让助手用 baize_inbox 检查任务。${hosted ? '电脑上需安装本项目的 baize 命令。' : ''}</p>
 <textarea id="config" readonly rows="6" aria-label="MCP 配置" class="sp">${esc(JSON.stringify(config, null, 2))}</textarea>
 <details class="sp"><summary>使用 A2A 客户端</summary><p class="dim sp">Agent Card 地址</p><input aria-label="Agent Card" readonly value="${esc(location.origin)}/.well-known/agent-card.json"><label class="field" for="bearer">Bearer 凭据</label><input readonly type="password" id="bearer" value="${secret}">${btn('copy:bearer', '复制凭据', 'btn full')}</details>
 <p class="alert sp">只显示一次。请妥善保管，不要粘贴进对话或笔记。配对后还需要在客户端启动助手。</p>`,
    btn('copy:config', icon('copy') + '复制配置', 'btn') +
      primary(forwarding ? 'pick' : 'close', forwarding ? '选择助手' : '完成')
  )
  await load()
}
function available(t) {
  return `<div class="note">要求 ${showSkills(t.required)}　·　最多${modes[t.ceiling || 'deliver']}，${t.duration || 24} 小时</div>`
}
async function pick() {
  devices = (await api('devices')).devices
  if (!devices.length) return pair(true)
  const t = preview?.terms || room.terms
  modal(
    '交给我的 Agent',
    `<form id="forwardForm">${available(t)}
 <label class="field" for="which">选择助手</label><select id="which">${devices.map((d) => `<option value="${d.id}">${esc(d.label)} · ${showSkills(d.skills)}</option>`).join('')}</select>
 <div id="fit"></div>
 <div class="permissions"><label><span><b>按能力自动申请</b><small>开启后由工作区按预设生成申请。关闭后，助手可先根据摘要提交计划。</small></span><input type="checkbox" id="automatic" checked></label></div>
 <p class="dim">先发标题、时限和能力要求。你确认后，助手才能看简报和验收标准。</p>
 ${submit('发送摘要并核对权限')}</form>`,
    btn('pairMore', '添加另一个助手', 'btn text')
  )
  showFit()
}
function showFit() {
  const d = devices.find((x) => x.id === q('which').value)
  const t = preview?.terms || room.terms
  const missing = (t.required || []).filter((x) => !d.skills.includes(x))
  const mode =
    modeList[Math.min(modeList.indexOf(d.mode), modeList.indexOf(t.ceiling || 'deliver'))]
  q('fit').innerHTML = missing.length
    ? `<p class="alert sp">缺少${showSkills(missing)}能力。请更换助手或本人完成。</p>`
    : `<p class="note green">符合项目要求。可申请${modes[mode]}，最长 ${Math.min(t.duration || 24, d.hours)} 小时。</p>`
  q('forwardForm').querySelector('[type=submit]').disabled = !!missing.length
}
async function shareBrief() {
  const data = await api('forward', {
    ...(preview ? invite : { id: room.id, turn: room.turn }),
    client: q('which').value,
    automatic: q('automatic').checked
  })
  showRequest(data)
}
function showRequest(r) {
  if (!r || r.state === 'expired') throw Error('申请已失效，请刷新后重试。')
  reviewing = r
  if (r.state === 'active') return go('board', r.room)
  const p = r.proposal
  modal(
    p ? '核对参与申请' : '等待助手申请',
    `<div class="summary5"><span class="person">${first(r.label)}</span><div><b>${esc(r.label)}</b><small>${esc(r.terms.title)}</small></div></div>
 <details><summary>查看简报和验收标准</summary><p class="bodytext sp">${esc(r.terms.brief)}</p><p class="bodytext sp">${esc(r.terms.criterion)}</p>${available(r.terms)}</details>
 ${
   !r.readable && r.match.eligible
     ? `<p class="note">助手目前只看得到摘要。允许阅读后，助手可以看到上面的简报和验收标准。起草和交付仍要单独批准。</p>${primary('readBrief', '允许助手阅读简报')}`
     : p
       ? `<div class="sp">${pill(p.automatic ? '按预设生成' : '来自助手', 'blue')}</div><p class="bodytext sp">${esc(p.plan)}</p>
 <form id="approvalForm">${constraints('review', p.mode, p.hours, p.mode, p.hours)}
 <p class="sp" id="warning"></p>${submit(r.joining ? '确认加入并授权' : '确认授权')}</form>`
       : `<p class="note">${r.match.eligible ? '简报已分享。请让助手用 baize_inbox 读取，再用 baize_apply 提交申请。你也可以稍后在「我的 Agent」中查看。' : '缺少能力：' + showSkills(r.match.missing)}</p>`
 }`,
    btn('decline:' + r.request, p ? '拒绝申请' : '撤回分享', 'btn') +
      (p ? '' : btn('request:' + r.request, '刷新进度', 'btn dark'))
  )
  if (p && r.readable) explain()
}
function explain() {
  const mode = q('reviewMode').value
  q('warning').className = 'sp ' + (mode === 'deliver' ? 'alert' : 'note')
  q('warning').textContent =
    {
      read: '只读简报和最新修改意见。',
      draft: '草稿先给你看，由你决定是否提交。',
      deliver: '助手可跳过你的预览，直接向负责人交付。'
    }[mode] +
    (reviewing.joining ? ' 确认后你将承担交付责任。' : '') +
    ' 授权最晚在连接到期时结束。'
}
async function approve() {
  const res = await api('approve', {
    request: reviewing.request,
    revision: reviewing.proposal.revision,
    ...limits('review')
  })
  history.replaceState(null, '', '#board/' + res.id)
  await route()
  toast('已授权，助手可以读取当前任务。')
}
function draw() {
  heading()
  document.body.classList.toggle('retro', view === 'find')
  if (!user || preview) app.innerHTML = welcome()
  else if (view === 'assistants' || (view === 'lock' && !room)) app.innerHTML = agentCenter()
  else if (['board', 'lock'].includes(view) && !room)
    app.innerHTML =
      title('还没有项目', '创建一个邀请，或去找项目。', primary('go:invite', '发起合作')) +
      starters()
  else if (['board', 'lock'].includes(view) && room.state === 'waiting') app.innerHTML = waiting()
  else
    app.innerHTML = {
      home: dashboard,
      board,
      lock: auth,
      work: portfolio,
      invite: inviteForm,
      find
    }[view]()
  if (trial && view === 'assistants' && requests.some((r) => r.state === 'pending')) {
    app.querySelector('.title p').textContent =
      '点开待确认的申请，核对权限并授权。几秒后，去黑板查看私人草稿。'
  }
  if (q('inviteForm')) updateTicket()
  if (q('permissionPreview')) updatePermission()
}
function warn(error) {
  const msg =
    error.message === 'Failed to fetch' ? '暂时连不上工作区，请检查服务后刷新。' : error.message
  if (box.open) {
    if (!q('msg'))
      box.insertAdjacentHTML('beforeend', '<p class="alert sp" id="msg" role="alert"></p>')
    q('msg').textContent = msg
  } else toast(msg)
}
function syncLabel(txt) {
  q('sync').textContent = txt
}
async function load(poll = false) {
  const generation = ++epoch
  if (!user || preview) {
    draw()
    return
  }
  const data = await api('list')
  if (['assistants', 'home', 'lock'].includes(view)) {
    const response = await api('requests')
    data.requests = response.requests
    if (view !== 'home') data.devices = (await api('devices')).devices
  }
  const focus = ['board', 'lock'].includes(view)
  const id = focus
    ? room?.id || data.rooms.find((t) => t.state !== 'waiting')?.id || data.rooms[0]?.id
    : null
  const found = data.rooms.some((t) => t.id === id)
  const current = found ? await api('view', { id }) : null
  if (generation !== epoch || (poll && (busy || box.open))) return
  const next = JSON.stringify([data, current])
  syncLabel('已同步')
  if (poll && version === next) return
  if (poll && view === 'lock' && q('agentForm') && JSON.stringify(room) === JSON.stringify(current))
    return
  version = next
  requests = data.requests || []
  devices = data.devices || []
  rooms = data.rooms
  discover = data.discover
  if (focus) room = current
  draw()
}
async function route() {
  epoch++
  if (box.open) box.close()
  const [page, id, token] = location.hash.slice(1).split('/')
  if (['join', 'new', 'room'].includes(page)) {
    location.replace('/legacy' + location.hash)
    return
  }
  invite = null
  preview = null
  view =
    nav.some((x) => x[0] === page) || page === 'invite' || page === 'assistants' ? page : 'home'
  if (page === 'invite' && id) {
    invite = { id, invite: token }
    try {
      preview = await api('preview', invite)
    } catch {
      invite = null
      view = 'home'
      heading()
      app.innerHTML = title(
        '这份邀请已失效',
        '可能已被接受或撤回。请让发起人重新生成链接。',
        primary('go:home', '返回工作台')
      )
      view = 'expired'
      return
    }
    creating = true
    kind = preview.role === 'owner' ? 'company' : 'personal'
  }
  if (['board', 'lock'].includes(view) && id) room = { id }
  await load()
  window.scrollTo(0, 0)
}
async function go(page, id) {
  const hash = '#' + page + (id ? '/' + id : '')
  if (location.hash !== hash) history.pushState(null, '', hash)
  await route()
}
async function save(action, params = {}) {
  await api(action, { id: room.id, ...params })
  if (box.open) box.close()
  await load()
}
function writeNote(action, label, max, value = '') {
  modal(
    label,
    `<form id="message" data-op="${action}"><textarea required class="sp" aria-label="${label}" maxlength="${max}" rows="8">${esc(value)}</textarea>${submit(label)}</form>`
  )
  box.querySelector('textarea').focus()
}
function profile() {
  modal(
    '我的账号',
    kv([
      ['名称', user.name],
      ['账号', user.login],
      ['类型', user.kind === 'company' ? '企业' : '个人'],
      ['工作区', location.host]
    ]) +
      '<p class="note">在同一服务登录这个账号，可以继续之前的项目。名称和账号类型由本人填写。</p>',
    btn('logout', '退出登录', 'btn') + primary('go:assistants', '我的 Agent')
  )
}
async function act(action, el) {
  const [a, id] = action.split(':')
  switch (a) {
    case 'readBrief':
      return showRequest(await api('authorizeRead', { request: reviewing.request }))
    case 'pair':
      return pair()
    case 'pairMore':
      return pair(true)
    case 'pick':
      return pick()
    case 'unpair':
      return modal(
        '解除连接',
        '<p class="sp">该助手的全部项目授权和待处理申请将失效，未提交的草稿会被清除。</p>',
        btn('close', '返回', 'btn') + primary('detach:' + id, '确认解除')
      )
    case 'detach':
      await api('unpair', { client: id })
      box.close()
      return load()
    case 'request':
      return showRequest((await api('requests')).requests.find((r) => r.request === id))
    case 'decline':
      await api('decline', { request: id })
      box.close()
      await load()
      return toast('已结束这份申请。')
    case 'close':
      box.close()
      return
    case 'go':
      selected = null
      theme = 0
      return go(id, ['board', 'lock'].includes(id) ? room?.id : null)
    case 'refresh':
      return routeRefresh()
    case 'profile':
      return profile()
    case 'register':
    case 'login':
      creating = a === 'register'
      draw()
      return
    case 'kind':
      kind = id
      document.querySelectorAll('#entry .picks button').forEach((b) => {
        b.classList.toggle('chosen', b === el)
        b.setAttribute('aria-pressed', String(b === el))
      })
      q('entry').querySelector('label[for=name]').textContent =
        id === 'company' ? '团队名称' : '你的名字'
      return
    case 'logout':
      await api('logout')
      location.reload()
      return
    case 'board':
      return go('board', id)
    case 'template':
      selected = id
      theme = +id
      return go('invite')
    case 'filter':
      filter = id
      draw()
      return
    case 'offer': {
      const t = discover.find((t) => t.id === id)
      return go('invite', id + '/' + t.invite)
    }
    case 'style':
      theme = +id
      document.querySelectorAll('.designs button').forEach((b, i) => {
        b.classList.toggle('picked', i === theme)
        b.setAttribute('aria-pressed', String(i === theme))
      })
      updateTicket()
      return
    case 'join': {
      const t = await api('join', invite)
      history.replaceState(null, '', '#board/' + t.id)
      return route()
    }
    case 'copy': {
      const input = q(id)
      input.select()
      try {
        await navigator.clipboard.writeText(input.value)
        el.textContent = '已复制'
      } catch {
        el.textContent = '已选中，请手动复制'
      }
      return
    }
    case 'rotate':
    case 'cancel':
    case 'revoke':
    case 'removeReader': {
      const [heading, body] = {
        rotate: ['重新生成链接', '原链接立即失效。公开邀请将重新出现在「找项目」中。'],
        cancel: ['撤回邀请', '当前链接将失效，邀请也会从「找项目」中移除。'],
        revoke: ['撤销授权', '助手将无法继续访问。未提交的私人草稿会被清除。'],
        removeReader: [
          '移除协作者',
          '对方将失去项目访问权，已有笔记保留。未使用的协作链接也会失效。'
        ]
      }[a]
      modal(
        heading,
        `<p class="sp">${body}</p>`,
        btn('close', '返回', 'btn') + primary('confirm:' + a + (id ? ':' + id : ''), '确认')
      )
      return
    }
    case 'confirm': {
      if (id === 'revoke') return save('disconnect', { generation: room.connection.generation })
      if (id === 'removeReader') {
        await save(id, { member: action.split(':')[2] })
        return people()
      }
      return save(id)
    }
    case 'brief': {
      const t = room.terms
      const feedback = room.versions.at(-1)?.feedback
      const text = [
        '请按下方要求起草一份文字交付物，交由我复核。仅使用提供的资料，不要执行外部操作。',
        t.title,
        t.brief,
        '验收标准\n' + t.criterion,
        feedback ? '最近的修改意见\n' + feedback : null
      ]
        .filter(Boolean)
        .join('\n\n')
      modal(
        '复制任务给助手',
        `<p class="note">请先核对允许交给助手的内容。复制后，把助手写的草稿贴回「提交成果」亲自确认。这样不会授予助手工作区访问权。</p><textarea class="sp" id="briefText" aria-label="交给助手的任务" rows="10">${esc(text)}</textarea>`,
        btn('close', '完成', 'btn') + primary('copy:briefText', icon('copy') + '复制任务')
      )
      return
    }
    case 'proposeTransfer':
      return save(a, { turn: room.turn, member: id })
    case 'confirmTransfer':
    case 'cancelTransfer':
      return save(a, { proposal: id })
    case 'people':
      return people()
    case 'inviteReader':
    case 'cancelReader':
      await save(a)
      return people()
    case 'newNote':
      return writeNote('comment', '发布共享笔记', 2000)
    case 'submit':
      return writeNote('submit', '确认提交成果', 12000, room.draft?.text)
    case 'revise':
      return writeNote('revise', '发送修改意见', 1500)
    case 'review': {
      const v = room.versions.at(-1)
      modal(
        '核对第 ' + room.versions.length + ' 版',
        `<h3 class="sp">验收标准</h3><p class="bodytext">${esc(room.terms.criterion)}</p><h3 class="sp">本次交付</h3><p class="bodytext">${esc(v.text)}</p><div class="note">验收会关闭交付和笔记，结束 Agent 授权。</div>`,
        btn('revise', '要求修改', 'btn') + primary('accept', '确认验收')
      )
      return
    }
    case 'accept':
      return save('accept', { receipt: room.versions.at(-1).receipt })
    case 'public':
      return modal(
        '名片预览',
        `<p class="bodytext sp">${esc(passText())}</p>`,
        primary('export', '导出记录')
      )
    case 'export':
      return exportText('work', passText())
  }
}
async function send(form) {
  switch (form.id) {
    case 'pairForm':
      return paired()
    case 'forwardForm':
      return shareBrief()
    case 'approvalForm':
      return approve()
    case 'entry': {
      const data = { login: q('login').value, password: q('password').value }
      if (creating)
        Object.assign(data, {
          name: q('name').value,
          kind,
          ...(invite ? { invitation: invite } : {})
        })
      const result = await api(creating ? 'register' : 'login', data, q('code')?.value)
      user = result.user
      localStorage.setItem('baize5-visited', 'yes')
      return route()
    }
    case 'inviteForm': {
      const t = await api('create', invitationData(), q('code')?.value)
      selected = null
      return go('board', t.id)
    }
    case 'message': {
      const a = form.dataset.op
      return save(a, {
        text: form.querySelector('textarea').value,
        ...(a === 'submit'
          ? { turn: room.turn }
          : a === 'revise'
            ? { receipt: room.versions.at(-1).receipt }
            : {})
      })
    }
    case 'agentForm': {
      const { config } = await api('connect', { id: room.id, turn: room.turn, ...grantFields() })
      modal(
        '连接你的 Agent',
        `<p class="sp">复制到支持 MCP 的助手配置中，重新连接后让它读取任务。${hosted ? '助手所在的电脑需要安装 baize 命令。' : ''}</p><div class="alert sp">这段配置含一次显示的访问凭据，请勿粘贴到聊天里或发给别人。丢失时先撤销再授权。</div><textarea id="config" aria-label="MCP 配置" class="sp" rows="7" readonly>${esc(JSON.stringify(config, null, 2))}</textarea>`,
        btn('close', '完成', 'btn') + primary('copy:config', icon('copy') + '复制配置')
      )
      return load()
    }
  }
}
async function guard(f) {
  if (busy) return
  busy = true
  epoch++
  try {
    await f()
  } catch (e) {
    warn(e)
  } finally {
    busy = false
  }
}
async function routeRefresh() {
  if (view === 'invite' && !preview && user) {
    toast('填写中的邀请已保留。')
    return
  }
  if (!user || preview || view === 'expired') return route()
  await load()
  toast('已更新')
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-action]')
  if (!b) return
  e.preventDefault()
  guard(() => act(b.dataset.action, b))
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  guard(() => send(e.target))
})
document.addEventListener('input', (e) => {
  if (e.target.form?.id === 'inviteForm') updateTicket()
  if (e.target.form?.id === 'agentForm') updatePermission()
})
document.addEventListener('change', (e) => {
  const t = e.target
  if (t.id === 'which') showFit()
  if (t.id === 'reviewMode') explain()
  if (t.id === 'allow') q('bounds').hidden = !t.checked
  if (t.id === 'choose') guard(() => go(view, t.value))
  if (t.id === 'period') {
    period = +t.value
    draw()
  }
  if (t.id === 'scope') scope = t.checked
})
box.addEventListener('close', () => {
  if (!box.open) box.replaceChildren()
})
window.addEventListener('hashchange', () => guard(route))
async function poll() {
  if (
    !user ||
    preview ||
    busy ||
    refreshing ||
    box.open ||
    document.hidden ||
    view === 'invite' ||
    view === 'expired'
  )
    return
  refreshing = true
  try {
    await load(true)
  } catch {
    syncLabel('同步中断，正在重试')
  } finally {
    refreshing = false
  }
}
window.addEventListener('focus', poll)
setInterval(poll, 4000)
guard(async () => {
  ;({ user, hosted, trial } = await api('me'))
  if (trial) {
    document
      .querySelector('header')
      .insertAdjacentHTML(
        'afterend',
        '<div class="practice-note">本机演练　·　虚构项目，规则助手，无外部模型。请勿输入真实资料。</div>'
      )
    document.title = 'B.A.I.Z.E. · 本机演练'
  }
  creating = !user && !localStorage.getItem('baize5-visited')
  if (user) localStorage.setItem('baize5-visited', 'yes')
  await route()
})
