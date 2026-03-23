/**
 * Rookus UI primitives — complete design system.
 * ORDER MATTERS: Spinner must be defined before Btn (which uses it).
 */
import { colors, gradients, STATUS_COLORS } from '@/lib/design'

// ─── Spinner (defined first — used by Btn below) ──────────────────────────────
export function Spinner({ size = 16, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth="2" strokeLinecap="round"
      className="spin" style={{ display:'inline-block', flexShrink:0 }}>
      <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/>
    </svg>
  )
}

// ─── Card ─────────────────────────────────────────────────────────────────────
export function Card({ children, style = {}, onClick, hoverable = false }) {
  const base = { background: colors.card, border: `1px solid ${colors.border}`, borderRadius: 16, padding: 24, transition: 'all 0.2s', cursor: onClick ? 'pointer' : 'default', ...style }
  return (
    <div
      onClick={onClick}
      style={base}
      onMouseEnter={e => { if (hoverable || onClick) { e.currentTarget.style.borderColor = colors.borderLight; e.currentTarget.style.background = colors.cardHover } }}
      onMouseLeave={e => { if (hoverable || onClick) { e.currentTarget.style.borderColor = colors.border; e.currentTarget.style.background = style.background ?? colors.card } }}
    >
      {children}
    </div>
  )
}

// ─── Btn ──────────────────────────────────────────────────────────────────────
const BTN_SIZES = {
  sm: { padding: '6px 14px',  fontSize: 13 },
  md: { padding: '10px 20px', fontSize: 14 },
  lg: { padding: '14px 28px', fontSize: 16 },
}
const BTN_VARIANTS = {
  primary: { background: gradients.primary, color: '#fff', border: 'none' },
  ghost:   { background: 'transparent', color: colors.text,  border: `1px solid ${colors.border}` },
  danger:  { background: 'transparent', color: colors.red,   border: `1px solid ${colors.red}` },
  gold:    { background: gradients.gold,  color: '#fff', border: 'none' },
  green:   { background: gradients.green, color: '#fff', border: 'none' },
}

export function Btn({ children, onClick, variant = 'primary', size = 'md', disabled = false, loading = false, style = {} }) {
  const isDisabled = disabled || loading
  return (
    <button
      onClick={isDisabled ? undefined : onClick}
      onMouseEnter={e => { if (!isDisabled) e.currentTarget.style.opacity = '0.85' }}
      onMouseLeave={e => { if (!isDisabled) e.currentTarget.style.opacity = '1' }}
      style={{
        ...BTN_SIZES[size],
        ...BTN_VARIANTS[variant],
        borderRadius:  10,
        fontWeight:    600,
        fontFamily:    'inherit',
        display:       'inline-flex',
        alignItems:    'center',
        gap:           8,
        transition:    'all 0.2s',
        opacity:       isDisabled ? 0.5 : 1,
        cursor:        isDisabled ? 'not-allowed' : 'pointer',
        whiteSpace:    'nowrap',
        ...style,
      }}
    >
      {loading && <Spinner size={14} />}
      {children}
    </button>
  )
}

// ─── Badge ────────────────────────────────────────────────────────────────────
export function Badge({ children, color = colors.accent }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center',
      padding: '3px 10px', background: color + '22', color,
      borderRadius: 20, fontSize: 12, fontWeight: 600,
      border: `1px solid ${color}44`, whiteSpace: 'nowrap',
    }}>
      {children}
    </span>
  )
}

// ─── StatusBadge ─────────────────────────────────────────────────────────────
export function StatusBadge({ status }) {
  const LABELS = { planning:'Planning', in_progress:'In Progress', active:'Active', completed:'Completed', paused:'Paused' }
  return <Badge color={STATUS_COLORS[status] ?? colors.textMuted}>{LABELS[status] ?? status}</Badge>
}

// ─── Input / Textarea ─────────────────────────────────────────────────────────
export function Input({ value, onChange, placeholder, type = 'text', rows, disabled, style = {}, onKeyDown }) {
  const base = {
    background: colors.bg, border: `1px solid ${colors.border}`, borderRadius: 10,
    padding: '10px 14px', color: colors.text, fontSize: 14, width: '100%',
    transition: 'border-color 0.2s', lineHeight: 1.5, fontFamily: 'inherit', ...style,
  }
  const focus = e => (e.target.style.borderColor = colors.accent)
  const blur  = e => (e.target.style.borderColor = colors.border)
  if (rows) {
    return <textarea value={value} onChange={onChange} placeholder={placeholder}
      rows={rows} disabled={disabled} style={{ ...base, resize: 'vertical' }}
      onFocus={focus} onBlur={blur} onKeyDown={onKeyDown} />
  }
  return <input type={type} value={value} onChange={onChange} placeholder={placeholder}
    disabled={disabled} style={base} onFocus={focus} onBlur={blur} onKeyDown={onKeyDown} />
}

// ─── Select ───────────────────────────────────────────────────────────────────
export function Select({ value, onChange, options, style = {} }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} style={{
      background: colors.bg, border: `1px solid ${colors.border}`, borderRadius: 10,
      padding: '10px 14px', color: colors.text, fontSize: 14, width: '100%',
      cursor: 'pointer', fontFamily: 'inherit', ...style,
    }}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

// ─── Label ────────────────────────────────────────────────────────────────────
export function Label({ children }) {
  return (
    <label style={{ fontSize: 13, fontWeight: 600, color: colors.textDim, marginBottom: 6, display: 'block', letterSpacing: '0.02em' }}>
      {children}
    </label>
  )
}

// ─── ProgressBar ──────────────────────────────────────────────────────────────
export function ProgressBar({ value, color = colors.accent }) {
  return (
    <div style={{ height: 6, background: colors.border, borderRadius: 3, overflow: 'hidden', flex: 1 }}>
      <div style={{ height: '100%', width: `${Math.min(100, Math.max(0, value))}%`, background: color, borderRadius: 3, transition: 'width 0.5s ease' }} />
    </div>
  )
}

// ─── Stat card ────────────────────────────────────────────────────────────────
export function Stat({ label, value, icon: Ic, color = colors.accent }) {
  return (
    <Card style={{ textAlign: 'center', padding: 20 }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: color + '22', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px', color }}>
        {Ic && <Ic size={20} />}
      </div>
      <div style={{ fontSize: 32, fontWeight: 800, fontFamily: "'Syne', sans-serif", color: colors.text }}>{value}</div>
      <div style={{ fontSize: 12, color: colors.textMuted, marginTop: 4 }}>{label}</div>
    </Card>
  )
}

// ─── LoadingDots ──────────────────────────────────────────────────────────────
export function LoadingDots({ label = 'Thinking…' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: colors.textMuted, padding: '12px 0' }}>
      <Spinner size={16} color={colors.accent} />
      <span style={{ fontSize: 13 }}>{label}</span>
    </div>
  )
}

// ─── EmptyState ───────────────────────────────────────────────────────────────
export function EmptyState({ icon: Ic, title, body, action }) {
  return (
    <Card style={{ textAlign: 'center', padding: '64px 0' }}>
      {Ic && <Ic size={48} style={{ color: colors.textMuted, margin: '0 auto 16px', display: 'block' }} />}
      <h3 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 700, marginBottom: 8 }}>{title}</h3>
      {body   && <p style={{ color: colors.textMuted, marginBottom: 20 }}>{body}</p>}
      {action && action}
    </Card>
  )
}

// ─── PageHeader ───────────────────────────────────────────────────────────────
export function PageHeader({ title, subtitle }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <h1 style={{ fontFamily: "'Syne',sans-serif", fontWeight: 800, fontSize: 28 }}>{title}</h1>
      {subtitle && <p style={{ color: colors.textMuted, marginTop: 4 }}>{subtitle}</p>}
    </div>
  )
}
