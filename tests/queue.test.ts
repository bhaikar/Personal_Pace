import 'fake-indexeddb/auto'
import { describe, it, expect } from 'vitest'
import { newTask, type Change, type Table } from '../src/data/model'
import {
  enqueue,
  read,
  replay,
  visible,
  type Transport,
} from '../src/data/queue'
function fixture() {
  const owner = crypto.randomUUID(),
    task = { ...newTask(owner), title: 'A' },
    log: Change[] = []
  const transport: Transport = {
    async push(changes) {
      log.push(...changes)
    },
    async page(table: Table, after: number) {
      const changes = log.slice(after).filter((c) => c.table === table)
      return { changes, cursor: log.length }
    },
  }
  const write = (title: string) =>
    enqueue(owner, [{ table: 'tasks', row: { ...task, title } }])
  return { owner, task, transport, write, log }
}
describe('durable sync', () => {
  it('optimistically persists, replays, then confirms from the delta feed', async () => {
    const f = fixture()
    await f.write('Offline')
    expect(visible(await read(f.owner)).tasks[0].title).toBe('Offline')
    const state = await replay(f.owner, f.transport)
    expect(state.pending).toHaveLength(0)
    expect(state.confirmed.tasks[0].title).toBe('Offline')
    expect(state.cursors.tasks).toBe(1)
  })
  it('retains queued changes on transport failure and preserves writes made during replay', async () => {
    const f = fixture()
    await f.write('First')
    await expect(
      replay(f.owner, {
        ...f.transport,
        page: async () => {
          throw Error('Disconnected')
        },
      }),
    ).rejects.toThrow()
    expect((await read(f.owner)).pending).toHaveLength(1)
    const state = await replay(f.owner, {
      ...f.transport,
      push: async (changes) => {
        await f.transport.push(changes)
        await f.write('Second')
      },
    })
    expect(state.pending).toHaveLength(1)
    expect(visible(state).tasks[0].title).toBe('Second')
  })
  it('keeps a newer remote tombstone over an older offline edit', async () => {
    const f = fixture()
    await f.write('Stale')
    const future = new Date(Date.now() + 60000).toISOString()
    f.log.push({
      table: 'tasks',
      row: { ...f.task, updated_at: future, deleted_at: future },
    })
    const state = await replay(f.owner, f.transport)
    expect(visible(state).tasks[0].deleted_at).toBe(future)
  })
  it('isolates owners and rejects mismatched writes', async () => {
    const f = fixture(),
      other = crypto.randomUUID()
    await expect(
      enqueue(other, [{ table: 'tasks', row: f.task }]),
    ).rejects.toThrow()
    await f.write('Private')
    expect(visible(await read(other)).tasks).toHaveLength(0)
  })
})

it('preserves an existing occurrence when two devices generate the same successor', async () => {
  const f = fixture()
  await f.write('Already edited on the other device')
  await replay(f.owner, f.transport)
  const state = await enqueue(f.owner, [
    {
      table: 'tasks',
      row: { ...f.task, title: 'Generated successor' },
      if_absent: true,
    },
  ])
  expect(visible(state).tasks[0].title).toBe(
    'Already edited on the other device',
  )
})
