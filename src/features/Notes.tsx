import { MasterDetail, Input } from '../app/ui'
import { useRef, useState, useEffect } from 'react'
import { NoteOrder } from './NoteOrder'
import { pinNotes } from '../app/WidgetSync'
import { isNative } from '../platform'
import { Plus } from 'lucide-react'
import { Dialog } from '../app/Dialog'
import { useWorkspace } from '../app/workspace'
import { fresh, noteSchema, type Note } from '../data/model'
import { conflicted, noteChanged } from '../lib/editing'
import { Colors, PinDelete } from './ToolControls'

function Preview({ text }: { text: string }) {
  return (
    <div className="tool-preview">
      {text.split('\n').map((line, i) => {
        const parts = line
          .replace(/^##? /, '')
          .replace(/^- \[ \] /, '☐ ')
          .replace(/^- \[x\] /i, '☑ ')
          .replace(/^- /, '• ')
          .split(/(\*\*[^*]+\*\*|\[[^\]]+\]\(https?:\/\/[^)]+\))/g)
          .map((p, k) => {
            if (k % 2 === 0) return p
            if (p.startsWith('**'))
              return <strong key={k}>{p.slice(2, -2)}</strong>
            const j = p.indexOf('](')
            return (
              <a
                key={k}
                href={p.slice(j + 2, -1)}
                rel="noopener noreferrer"
                target="_blank"
              >
                {p.slice(1, j)}
              </a>
            )
          })
        return /^##? /.test(line) ? (
          <h2 key={i}>{parts}</h2>
        ) : (
          <p key={i}>{line ? parts : <br />}</p>
        )
      })}
    </div>
  )
}
const toolbar = [
  ['Heading', '## ', ''],
  ['Bold', '**', '**'],
  ['List', '- ', ''],
  ['Checkbox', '- [ ] ', ''],
  ['Link', '[', '](https://)'],
]
function Editor({ initial, close }: { initial: Note; close: () => void }) {
  const w = useWorkspace()
  const remote = w.data.notes.find((n) => n.id === initial.id) ?? initial
  const key = 'pace-draft-' + w.owner + '-' + initial.id
  const [draft, set] = useState(() => {
    try {
      return noteSchema.parse(JSON.parse(localStorage.getItem(key) ?? 'null'))
    } catch {
      return initial
    }
  })
  const [base, reset] = useState(initial),
    [preview, show] = useState(false),
    [error, warn] = useState(''),
    [saving, busy] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null),
    own = useRef<Note[]>([])
  const conflict =
    conflicted(remote, base, own.current) ||
    !!(
      localStorage.getItem(key) &&
      Date.parse(draft.updated_at) !== Date.parse(base.updated_at) &&
      !own.current.length &&
      noteChanged(draft, remote)
    )
  const dirty = noteChanged(draft, remote)
  function edit(p: Partial<Note>) {
    const n = { ...draft, ...p, updated_at: base.updated_at }
    try {
      localStorage.setItem(key, JSON.stringify(n))
    } catch {
      /* IndexedDB can still persist the edit. */
    }
    set(n)
    warn('')
  }
  async function commit() {
    if (saving || conflict || !dirty) return
    busy(true)
    own.current.push(draft)
    try {
      await w.save([{ table: 'notes', row: draft, base_at: remote.updated_at }])
      if (localStorage.getItem(key) === JSON.stringify(draft))
        localStorage.removeItem(key)
    } catch (e) {
      warn(String(e))
      own.current.pop()
    } finally {
      busy(false)
    }
  }
  useEffect(() => {
    if (!dirty || conflict || error || saving) return
    const timer = setTimeout(() => void commit(), 500)
    const flush = () => {
      if (document.hidden) void commit()
    }
    document.addEventListener('visibilitychange', flush)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', flush)
    }
  }, [draft, conflict, dirty, error, saving])
  function format(prefix: string, suffix: string) {
    const input = area.current
    if (!input) return
    const { selectionStart: a, selectionEnd: b } = input
    const value = input.value.slice(a, b) || 'text'
    const pre =
      prefix.endsWith(' ') && a && input.value[a - 1] !== '\n'
        ? '\n' + prefix
        : prefix
    edit({
      content:
        input.value.slice(0, a) + pre + value + suffix + input.value.slice(b),
    })
    requestAnimationFrame(() => {
      input.focus()
      input.setSelectionRange(a + pre.length, a + pre.length + value.length)
    })
  }
  return (
    <Dialog
      title="Note"
      close={() => {
        if (!saving && !conflict && !error) void commit().then(close)
      }}
    >
      <div className="tool-stack">
        {conflict && (
          <section role="alert">
            Updated on another device{remote.deleted_at ? ' · deleted' : ''}
            <div className="tool-row">
              <button
                onClick={() => {
                  localStorage.removeItem(key)
                  reset(remote)
                  set(remote)
                  own.current = []
                  if (remote.deleted_at) close()
                }}
              >
                Reload
              </button>
              <button
                onClick={() => {
                  reset(remote)
                  own.current = []
                  const n = {
                    ...draft,
                    updated_at: remote.updated_at,
                    deleted_at: null,
                  }
                  set(n)
                  localStorage.setItem(key, JSON.stringify(n))
                }}
              >
                Keep mine
              </button>
            </div>
          </section>
        )}
        <input
          aria-label="Note title"
          placeholder="Untitled"
          value={draft.title}
          onChange={(e) => edit({ title: e.target.value })}
        />
        <div className="tool-row">
          <Colors value={draft.color} change={(color) => edit({ color })} />
          <button onClick={() => edit({ pinned: !draft.pinned })}>
            {draft.pinned ? 'Unpin' : 'Pin'}
          </button>
        </div>
        <div className="tool-row">
          {!preview &&
            toolbar.map(([label, p, s]) => (
              <button key={label} onClick={() => format(p, s)}>
                {label}
              </button>
            ))}
          <button className="primary" onClick={() => show(!preview)}>
            {preview ? 'Write' : 'Preview'}
          </button>
        </div>
        {preview ? (
          <Preview text={draft.content} />
        ) : (
          <div className="markdown">
            <textarea
              onScroll={(e) => {
                const pre = e.currentTarget.nextElementSibling
                if (pre) pre.scrollTop = e.currentTarget.scrollTop
              }}
              onSelect={(e) => {
                const field = e.currentTarget
                field.parentElement?.classList.toggle(
                  'selecting',
                  field.selectionStart !== field.selectionEnd
                )
              }}
              placeholder="Start writing…"
              aria-label="Note content"
              ref={area}
              value={draft.content}
              onChange={(e) => edit({ content: e.target.value })}
            />
            <pre aria-hidden="true">
              {draft.content
                .split(/(^##? |^- \[.\] |^- |\*\*|\[|\]\(|\))/gm)
                .map((part, i) => (i % 2 ? <span key={i}>{part}</span> : part))}
              {'\n'}
            </pre>
          </div>
        )}
        <small role="status">
          {error ||
            (conflict
              ? 'Autosave paused'
              : saving || dirty
              ? 'Saving…'
              : 'Saved on this device')}
        </small>
        {error && <button onClick={() => warn('')}>Retry</button>}
      </div>
    </Dialog>
  )
}
export function Notes({ initialId, showOrder }: { initialId: string; showOrder: boolean }) {
  const { owner, data, save, report } = useWorkspace()
  const [query, search] = useState(''),
    [ordering, order] = useState(showOrder),
    [opened, open] = useState<Note | null>(() =>
      data.notes.find(n => n.id === initialId && !n.pinned && !n.deleted_at) ?? null
    )
  const rows = data.notes
    .filter(
      (n) =>
        (!n.deleted_at ||
          localStorage.getItem('pace-draft-' + owner + '-' + n.id)) &&
        (n.title + ' ' + n.content).toLowerCase().includes(query.toLowerCase())
    )
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        Date.parse(b.updated_at) - Date.parse(a.updated_at)
    )
  async function add() {
    const row = {
      ...fresh(owner),
      title: '',
      content: '',
      color: null,
      created_at: new Date().toISOString(),
      pinned: false,
    }
    await save([{ table: 'notes', row }])
    open(row)
  }
  return (
    <>
      <header className="page-head">
        <h1>Notes</h1>
        <button
          className="primary"
          id="command-note"
          onClick={() => void add().catch((e) => report(String(e)))}
        >
          <Plus size={18} />
          New note
        </button>
      </header>
      <div className="tool-stack">
        <div className="tool-row">
          <button onClick={() => order(true)}>Widget order</button>
          {isNative() && <button onClick={() => void pinNotes(report)}>Add widget</button>}
        </div>
        <small>Pinned notes stay off widgets. Unpinned notes can show previews.</small>
        <Input
          type="search"
          placeholder="Search notes"
          aria-label="Search notes"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <div>
          <MasterDetail
            items={rows}
            label={(n) => n.title || 'Untitled'}
            render={(n) => (
              <article
                key={n.id}
                className="card tool-stack"
                style={{
                  borderTopColor: n.color ?? undefined,
                  borderTopWidth: 1,
                }}
              >
                <button
                  style={{
                    display: 'block',
                    textAlign: 'left',
                    background: 'transparent',
                  }}
                  onClick={() => open(n)}
                >
                  {localStorage.getItem('pace-draft-' + owner + '-' + n.id) && (
                    <small>Review local draft</small>
                  )}
                  <h2>{n.title || 'Untitled'}</h2>
                  <span className="excerpt">{n.content || 'Empty note'}</span>
                </button>
                <div className="tool-row">
                  <small className="grow">
                    {new Date(n.updated_at).toLocaleDateString()}
                  </small>
                  <PinDelete
                    pinned={n.pinned}
                    toggle={() =>
                      void save([
                        { table: 'notes', row: { ...n, pinned: !n.pinned } },
                      ])
                    }
                    remove={() =>
                      void save(
                        [
                          {
                            table: 'notes',
                            row: { ...n, deleted_at: new Date().toISOString() },
                          },
                        ],
                        'Note deleted',
                        [{ table: 'notes', row: n }]
                      )
                    }
                  />
                </div>
              </article>
            )}
          />
          {!rows.length && (
            <p className="empty">
              {query ? 'No matching notes.' : 'Capture an idea with New note.'}
            </p>
          )}
        </div>
      </div>
      {ordering && <NoteOrder close={() => order(false)} />}
      {opened && <Editor initial={opened} close={() => open(null)} />}
    </>
  )
}
