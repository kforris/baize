// Server-side client. Keep a separate instance for each signed-in human.
export function workspace(origin, { createCode, transport = fetch } = {}) {
  const base = new URL(origin)
  if (
    base.origin !== origin ||
    !(base.protocol === 'https:' || (base.protocol === 'http:' && base.hostname === '127.0.0.1'))
  )
    throw Error('Use an exact HTTPS origin or local loopback')
  let cookie = '',
    user
  async function call(method, body = {}) {
    if (!/^[a-zA-Z]+$/.test(method)) throw Error('Invalid operation')
    const res = await transport(`${origin}/api/team/${method}`, {
      method: 'POST',
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
      headers: {
        origin,
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
        ...(user ? { 'x-workspace-user': user } : {}),
        ...(['create', 'register'].includes(method) && createCode
          ? { 'x-create-code': createCode }
          : {})
      },
      body: JSON.stringify(body)
    })
    const json = await res.json()
    if (!res.ok) throw Object.assign(Error(json.error || 'Request failed'), { status: res.status })
    const fresh = res.headers.get('set-cookie')
    if (fresh) {
      cookie = fresh.split(';')[0]
      user = json.user?.id
    }
    return json
  }
  const view = (id) => call('view', { id })
  async function events(id, after) {
    const room = await view(id)
    const log = room.versions.flatMap((v) =>
      ['submitted', ...(v.feedback ? ['revision'] : []), ...(v.accepted ? ['accepted'] : [])].map(
        (type) => ({ id: room.id, type, receipt: v.receipt, cursor: v.receipt + '.' + type })
      )
    )
    const start = after ? log.findIndex((x) => x.cursor === after) + 1 : 0
    if (after && start === 0) throw Error('Unknown cursor. Reconcile against the current room.')
    return log.slice(start)
  }
  return Object.freeze({
    call,
    view,
    events,
    login: (credentials) => call('login', credentials),
    logout: () => call('logout'),
    create: (externalId, spec) => call('create', { ...spec, externalId }),
    join: (id, invite) => call('join', { id, invite }),
    submit: (id, turn, text) => call('submit', { id, turn, text }),
    accept: (id, receipt) => call('accept', { id, receipt }),
    revise: (id, receipt, text) => call('revise', { id, receipt, text }),
    disconnect: (id, generation) => call('disconnect', { id, generation })
  })
}
