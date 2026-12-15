import { Button } from './ui'
import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
export function Dialog({
  sheet = false,
  title,
  close,
  children,
}: {
  sheet?: boolean
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className={sheet ? 'sheet' : undefined}
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-body">
        {sheet && (
          <div
            className="handle"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId)
              e.currentTarget.dataset.y = String(e.clientY)
            }}
            onPointerUp={(e) => {
              if (e.clientY - Number(e.currentTarget.dataset.y) > 44) close()
            }}
          />
        )}
        <header className="section-head">
          <h2>{title}</h2>
          <Button className="icon" onClick={close} aria-label="Close">
            <X size={20} />
          </Button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function BottomSheet(props: Parameters<typeof Dialog>[0]) {
  return <Dialog {...props} sheet />
}
