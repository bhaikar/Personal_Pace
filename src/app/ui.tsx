import { useState } from 'react'
import type { ComponentProps, ReactNode } from 'react'
export function Panel({
  caption,
  children,
  className = '',
  ...props
}: ComponentProps<'section'> & { caption?: ReactNode }) {
  return (
    <section
      {...props}
      className={'card panel bg-surface border-line ' + className}
    >
      {caption && <h2 className="panel-caption">{caption}</h2>}
      {children}
    </section>
  )
}
export function Tile({
  heading,
  left,
  right,
  children,
  ...props
}: ComponentProps<'button'> & {
  heading: ReactNode
  left?: ReactNode
  right?: ReactNode
}) {
  return (
    <Button {...props} className={'tile card ' + (props.className ?? '')}>
      <strong>{heading}</strong>
      {children}
      <span className="tile-foot">
        <small>{left}</small>
        <span>{right}</span>
      </span>
    </Button>
  )
}
export function Bar({ ratio }: { ratio: number }) {
  const percent = Math.round(100 * Math.max(0, Math.min(1, ratio))),
    n = Math.round(percent / 10)
  return (
    <span className="bar text-accent">
      <span aria-hidden="true">
        [{'█'.repeat(n)}
        {'░'.repeat(10 - n)}]{' '}
      </span>
      {percent}%
    </span>
  )
}
export function Stat({
  value,
  label,
  ratio,
}: {
  value: ReactNode
  label: string
  ratio?: number
}) {
  return (
    <div className="stat">
      <small>{label}</small>
      <strong>{value}</strong>
      {ratio !== undefined && <Bar ratio={ratio} />}
    </div>
  )
}
export function Button({
  primary,
  className = '',
  ...props
}: ComponentProps<'button'> & { primary?: boolean }) {
  return (
    <button {...props} className={(primary ? 'primary ' : '') + className} />
  )
}
export function Input(props: ComponentProps<'input'>) {
  return (
    <span className="prompt-input">
      <span aria-hidden="true">&gt;</span>
      <input {...props} />
    </span>
  )
}
export function Tabs({
  children,
  label,
}: {
  children: ReactNode
  label: string
}) {
  return (
    <div className="pills" role="group" aria-label={label}>
      {children}
    </div>
  )
}
export function SegmentedControl<T extends string>({
  options,
  label,
  value,
  onChange,
}: {
  options: readonly T[]
  label: string
  value: T
  onChange: (v: T) => void
}) {
  return (
    <Tabs label={label}>
      {options.map((v) => (
        <Button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
        >
          {v}
        </Button>
      ))}
    </Tabs>
  )
}
export function Chip({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return <span className={'chip ' + className}>{children}</span>
}
export function Toast({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="toast">
      {children}
    </div>
  )
}
export function Menu({ children }: { children: ReactNode }) {
  return (
    <div
      className="menu tool-stack"
      onKeyDown={(e) => {
        if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return
        const items = Array.from(
          e.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')
        )
        if (!items.length) return
        e.preventDefault()
        const i = items.findIndex((b) => b === e.target)
        items[
          i < 0
            ? e.key === 'ArrowDown'
              ? 0
              : items.length - 1
            : (i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) %
              items.length
        ].focus()
      }}
    >
      {children}
    </div>
  )
}

// Keep local form drafts mounted while changing panes or resizing.
export function MasterDetail<T extends { id: string }>({
  items,
  label,
  render,
}: {
  items: T[]
  label: (item: T) => string
  render: (item: T) => ReactNode
}) {
  const [selected, select] = useState('')
  const current = items.find((item) => item.id === selected) ?? items[0]
  if (!current) return null
  return (
    <div className="split">
      <div className="master">
        {items.map((item) => (
          <Button
            key={item.id}
            aria-pressed={item === current}
            onClick={() => select(item.id)}
          >
            {label(item)}
          </Button>
        ))}
      </div>
      <div className="tools-grid panes">
        {items.map((item) => (
          <div
            key={item.id}
            className={item === current ? 'selected' : 'inactive'}
          >
            {render(item)}
          </div>
        ))}
      </div>
    </div>
  )
}
export function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values, 1)
  return (
    <div className="spark" aria-hidden="true">
      {values.map((v) => '▁▂▃▄▅▆▇█'[Math.round((7 * v) / max)]).join('')}
    </div>
  )
}
