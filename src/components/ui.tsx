import type { ButtonHTMLAttributes, ReactNode } from 'react'

export function Btn({
  active,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      {...rest}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition disabled:opacity-40 ${
        active
          ? 'bg-amber-400 text-black shadow'
          : 'bg-white/8 text-zinc-200 hover:bg-white/15 active:bg-white/20'
      } ${className}`}
    />
  )
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section className="border-b border-white/8 px-5 py-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-[11px] font-semibold tracking-[0.18em] text-zinc-400 uppercase">{title}</h3>
        {right}
      </div>
      {children}
    </section>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: T; label: ReactNode; title?: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="inline-flex rounded-lg bg-white/6 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          title={o.title}
          onClick={() => onChange(o.value)}
          className={`rounded-md px-3 py-1 text-sm transition ${
            value === o.value ? 'bg-zinc-100 text-black shadow' : 'text-zinc-300 hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Board area plus a slide-out control drawer. On wide screens the board
 * shrinks to stay fully visible beside the drawer; on tablets it overlays. */
export function Stage({
  board,
  controls,
  open,
  onClose,
}: {
  board: ReactNode
  controls: ReactNode
  open: boolean
  onClose: () => void
}) {
  return (
    <div className="relative h-full w-full overflow-hidden">
      <div
        className={`absolute inset-0 p-[3vmin] pt-[7vmin] transition-[right] duration-300 ${open ? 'lg:right-[420px]' : ''}`}
      >
        {board}
      </div>
      {open && <div className="absolute inset-0 bg-black/40 lg:hidden" onClick={onClose} />}
      <aside
        className={`absolute top-0 right-0 z-20 flex h-full w-[min(420px,100vw)] flex-col border-l border-white/10 bg-zinc-950 shadow-2xl transition-transform duration-300 ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <span className="text-sm font-semibold tracking-wide">Controls</span>
          <button onClick={onClose} className="rounded px-2 text-xl text-zinc-400 hover:text-white" aria-label="Close">
            ×
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{controls}</div>
      </aside>
    </div>
  )
}
