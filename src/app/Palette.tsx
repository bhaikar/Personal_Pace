import { useState } from 'react'
import { Dialog } from './Dialog'
import { Button, Input, Menu } from './ui'
function matches(name: string, query: string) {
  let i = 0
  for (const char of query.toLowerCase().trim()) {
    i = name.toLowerCase().indexOf(char, i) + 1
    if (!i) return false
  }
  return true
}
export function Palette({
  actions,
  close,
}: {
  actions: Record<string, () => void>
  close: () => void
}) {
  const [query, set] = useState('')
  const options = Object.keys(actions)
    .filter((name) => matches(name, query))
    .sort((a, b) => {
      const prefix = (s: string) =>
        Number(s.toLowerCase().startsWith(query.trim().toLowerCase()))
      return prefix(b) - prefix(a)
    })
  function run(name: string) {
    close()
    actions[name]()
  }
  return (
    <Dialog title="Commands" close={close}>
      <Menu>
        <Input
          data-initial-focus
          aria-label="Command"
          placeholder="Jump or run…"
          value={query}
          onChange={(e) => set(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === 'Enter' &&
              options.length &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault()
              run(options[0])
            }
          }}
        />
        {options.map((name) => (
          <Button key={name} onClick={() => run(name)}>
            {name}
          </Button>
        ))}
        {!options.length && <small>No matching commands</small>}
      </Menu>
    </Dialog>
  )
}
