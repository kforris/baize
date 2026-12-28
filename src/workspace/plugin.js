// Host application owns its authentication, source records and cursor storage.
export function installWorkspace(host, client) {
  const link = async ({ key, brief }) => {
    if (!key || brief.role !== 'owner') throw Error('Expected an owner job with a stable record ID')
    const { id } = await client.create(key, brief)
    const room = await client.view(id)
    return { id, state: room.state, invite: room.invite }
  }
  const sync = async ({ id }) => {
    const after = await host.cursor(id)
    const events = await client.events(id, after)
    for (const event of events) await host.recordOnce(id, event.cursor, event)
    return { count: events.length }
  }
  host.register('baize.open', link)
  host.register('baize.sync', sync)
  host.register('baize.review', async ({ id, receipt, feedback }) =>
    feedback === undefined ? client.accept(id, receipt) : client.revise(id, receipt, feedback)
  )
  host.register('baize.revoke', ({ id, generation }) => client.disconnect(id, generation))
  return { link, sync }
}
