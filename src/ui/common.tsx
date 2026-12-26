import { Check, ChevronDown, X, type LucideIcon } from 'lucide-react'
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import type { Field } from '../lab/catalog'
import { Laboratory } from '../lab/laboratory'
import { clamp } from '../physics/math'

export const lab = new Laboratory()
export const useLab = () => useSyncExternalStore(lab.subscribe, lab.read)
export const cx = (...classes: (string | boolean | undefined | null)[]) => classes.filter(Boolean).join(' ')
export const format = (v: number, digits = 3) => (Number.isFinite(v) ? String(+v.toFixed(digits)) : '—')
export const powerText = (watts: number) => {
  const [factor, unit] = watts >= 0.0001 || !watts ? [1e3, 'mW'] : watts >= 1e-7 ? [1e6, 'µW'] : [1e9, 'nW']
  return format(watts * Number(factor), 2) + ' ' + unit
}
export function IconButton({
  label,
  icon: Icon,
  size = 16,
  className,
  active,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string
  icon: LucideIcon
  size?: number
  active?: boolean
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('icon-btn', className, active && 'active')}
      {...props}
    >
      <Icon size={size} />
    </button>
  )
}
export function Popover({
  trigger,
  children,
  align = 'left',
  label,
  className,
  buttonClass = '',
  side = 'bottom',
}: {
  trigger: ReactNode
  children: ReactNode
  align?: 'center' | 'right' | 'left'
  label: string
  className?: string
  buttonClass?: string
  side?: 'bottom' | 'top'
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLButtonElement>(null)
  const pop = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!open || !pop.current || !ref.current) return
    const el = pop.current,
      anchor = ref.current
    const place = () => {
      const r = anchor.getBoundingClientRect()
      const x =
        align === 'right'
          ? r.right - el.offsetWidth
          : align === 'center'
            ? r.left + (r.width - el.offsetWidth) / 2
            : r.left
      const above = r.top - 7 - el.offsetHeight
      const y =
        (side === 'top' && above > 6) || (r.bottom + 7 + el.offsetHeight > innerHeight && above > 6)
          ? above
          : r.bottom + 7
      el.style.top = clamp(y, 7, innerHeight - el.offsetHeight - 7) + 'px'
      el.style.left = clamp(x, 7, innerWidth - el.offsetWidth - 7) + 'px'
    }
    const click = (e: PointerEvent) => {
      if (!el.contains(e.target as Node) && !anchor.contains(e.target as Node)) setOpen(false)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        anchor.focus()
        e.stopPropagation()
      }
      if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
        const nodes = Array.from(el.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
        const pos = nodes.indexOf(document.activeElement as HTMLButtonElement)
        nodes[(pos + (e.key === 'ArrowDown' ? 1 : -1) + nodes.length) % nodes.length]?.focus()
        e.preventDefault()
        e.stopPropagation()
      }
    }
    place()
    window.addEventListener('resize', place)
    document.addEventListener('pointerdown', click, true)
    document.addEventListener('keydown', key, true)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('pointerdown', click, true)
      document.removeEventListener('keydown', key, true)
    }
  }, [open, align, side])
  return (
    <>
      <button
        ref={ref}
        title={label}
        aria-label={label}
        aria-expanded={open}
        className={cx(buttonClass, open && 'opened')}
        onClick={() => setOpen(!open)}
      >
        {trigger}
      </button>
      {open &&
        createPortal(
          <div
            ref={pop}
            className={cx('popover', className)}
            onClick={(e) => {
              if ((e.target as Element).closest('button:not([data-stay])')) setOpen(false)
            }}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  )
}
export function Item({
  icon: Icon,
  children,
  active,
  hotkey,
  danger = false,
  ...other
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: LucideIcon
  active?: boolean
  hotkey?: string
  danger?: boolean
}) {
  return (
    <button className={cx('menu-item', danger && 'danger')} {...other}>
      {Icon && <Icon size={15} />}
      <span>{children}</span>
      {hotkey && <kbd>{hotkey}</kbd>}
      {active && <Check size={15} className="accent" />}
    </button>
  )
}
export function Section({
  title,
  children,
  open = true,
  extra,
}: {
  title: string
  children: ReactNode
  open?: boolean
  extra?: ReactNode
}) {
  const [expanded, set] = useState(open)
  return (
    <section className="section">
      <div className="section-title">
        <button onClick={() => set(!expanded)} aria-expanded={expanded}>
          <ChevronDown size={14} className={expanded ? '' : 'closed'} />
          {title}
        </button>
        {extra}
      </div>
      {expanded && <div className="section-body">{children}</div>}
    </section>
  )
}
export function NumberBox({
  label,
  value,
  onChange,
  min = -1e6,
  max = 1e6,
  step = 1,
  unit,
  prefix,
  digits = 3,
  disabled = false,
}: {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  unit?: string
  prefix?: ReactNode
  digits?: number
  disabled?: boolean
}) {
  const [draft, setDraft] = useState<string>()
  const commit = () => {
    if (
      draft !== undefined &&
      draft.trim() !== '' &&
      Number.isFinite(+draft) &&
      +draft !== +format(value, digits)
    )
      onChange(clamp(+draft, min, max))
    setDraft(undefined)
  }
  return (
    <label className={cx('number-box', prefix !== undefined && 'prefixed')}>
      {prefix}
      <input
        type="number"
        inputMode="decimal"
        aria-label={label}
        disabled={disabled}
        step={step}
        min={min}
        max={max}
        value={draft ?? format(value, digits)}
        onChange={(e) => setDraft(e.currentTarget.value)}
        onBlur={commit}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            e.currentTarget.blur()
          }
          if (e.key === 'Escape') {
            setDraft(undefined)
            e.stopPropagation()
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const v = draft !== undefined && draft !== '' ? +draft : value
            setDraft(undefined)
            onChange(
              clamp(
                v + (e.key === 'ArrowUp' ? 1 : -1) * step * (e.altKey ? 0.1 : e.shiftKey ? 10 : 1),
                min,
                max,
              ),
            )
          }
        }}
      />
      {unit && <span className="unit">{unit}</span>}
    </label>
  )
}
export function Slider({
  label,
  value,
  min,
  max,
  step,
  update,
  wavelength = false,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  update: (v: number) => void
  wavelength?: boolean
}) {
  return (
    <input
      className={cx('slider', wavelength && 'wave-slider')}
      type="range"
      aria-label={label + ' slider'}
      min={min}
      max={max}
      step={step}
      style={{ '--fill': clamp(((value - min) / (max - min)) * 100, 0, 100) + '%' } as CSSProperties}
      value={value}
      onChange={(e) => update(+e.target.value)}
      onPointerUp={lab.finish}
      onPointerCancel={lab.finish}
      onBlur={lab.finish}
      onKeyUp={lab.finish}
    />
  )
}
export function NumericField({
  field: f,
  value,
  update,
  slider = f.slider,
}: {
  field: Field
  value: number
  update: (v: number, drag: boolean) => void
  slider?: boolean
}) {
  const v = value / f.factor
  const common = { value: v, label: f.title, step: f.step, min: f.min, max: f.max }
  return (
    <div className={cx('property', slider && 'with-range')}>
      <div className="row">
        <span>{f.title}</span>
        <NumberBox {...common} unit={f.unit} onChange={(n) => update(n * f.factor, false)} />
      </div>
      {slider && (
        <Slider {...common} update={(n) => update(n * f.factor, true)} wavelength={f.unit === 'nm'} />
      )}
    </div>
  )
}
export function Toggle({ label, value, set }: { label: string; value: boolean; set: (v: boolean) => void }) {
  return (
    <button className="toggle-row" role="switch" aria-checked={value} onClick={() => set(!value)}>
      <span>{label}</span>
      <span className="toggle" />
    </button>
  )
}
export function Select({
  label,
  value,
  change,
  children,
  className = '',
}: {
  label: string
  value: string
  change: (s: string) => void
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cx('select', className)}>
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {children}
      </select>
      <ChevronDown size={13} />
    </label>
  )
}
export function Dialog({
  title,
  children,
  wide = false,
}: {
  title: string
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const close = () => lab.set({ modal: null })
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-header">
          <h2>{title}</h2>
          <IconButton label="Close dialog" icon={X} onClick={close} />
        </header>
        {children}
      </div>
    </dialog>
  )
}
