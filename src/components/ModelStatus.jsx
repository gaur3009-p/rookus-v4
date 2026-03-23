/**
 * ModelStatus panel — shows live status of all HF models.
 * Displayed in the Sidebar footer.
 *
 * FIXES vs original:
 *  - MODEL_LABELS keys match checkModelStatus() return keys (STUDIO/STRATEGY/CREATIVES/ANALYTICS/EMBED)
 *  - "SCORER" key removed — it was never returned by checkModelStatus()
 *  - Model sub-labels updated to match MODELS registry in ai.js
 *  - Added "No Key" status for when proxy returns 503 missing-key
 *  - hasKey state shown as a warning banner when key is absent
 */
import { useState, useEffect } from 'react'
import { checkModelStatus }    from '@/lib/ai'
import { colors }              from '@/lib/design'

// Must match keys returned by checkModelStatus() in ai.js
const MODEL_LABELS = {
  STUDIO:    { label: 'Studio Chat',  sub: 'Qwen2.5-72B'       },
  STRATEGY:  { label: 'Strategy',     sub: 'Mixtral-8x7B'       },
  CREATIVES: { label: 'Creatives',    sub: 'Llama-3.1-8B'       },
  ANALYTICS: { label: 'Analytics',    sub: 'Qwen2.5-72B'        },
  EMBED:     { label: 'Embeddings',   sub: 'all-MiniLM-L6-v2'  },
}

const STATUS_DOT = {
  online:  { color: '#10B981', label: 'Online'  },
  loading: { color: '#F59E0B', label: 'Loading' },
  error:   { color: '#EF4444', label: 'Error'   },
  offline: { color: '#64748B', label: 'Offline' },
  nokey:   { color: '#F97316', label: 'No Key'  },
  unknown: { color: '#94A3B8', label: '—'       },
}

export default function ModelStatus() {
  const [statuses, setStatuses] = useState({})
  const [open,     setOpen]     = useState(false)
  const [checking, setChecking] = useState(false)
  const [hasKey,   setHasKey]   = useState(true)

  const check = async () => {
    setChecking(true)
    try {
      // Check proxy health first to detect missing-key mode
      const health = await fetch('/hf/../health').catch(() => null)
      if (health?.ok) {
        const hData = await health.json().catch(() => ({}))
        setHasKey(hData.hasKey !== false)
      }

      const s = await checkModelStatus()

      // If proxy returned 503 no-key, mark all models accordingly
      const enriched = {}
      for (const [k, v] of Object.entries(s)) {
        if (v.code === 503 && v.status === 'error') {
          enriched[k] = { ...v, status: 'nokey' }
        } else {
          enriched[k] = v
        }
      }
      setStatuses(enriched)
    } catch (e) {
      console.error('Model status check failed:', e)
    }
    setChecking(false)
  }

  useEffect(() => { check() }, [])

  const onlineCount  = Object.values(statuses).filter(s => s?.status === 'online').length
  const total        = Object.keys(MODEL_LABELS).length
  const noKeyMode    = !hasKey

  // Summary dot colour
  const dotColor = noKeyMode
    ? '#F97316'
    : onlineCount > 0 ? '#10B981' : '#64748B'

  return (
    <div style={{ position: 'relative' }}>
      {/* Compact status button */}
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          display:    'flex',
          alignItems: 'center',
          gap:        8,
          padding:    '8px 12px',
          borderRadius: 10,
          cursor:     'pointer',
          background:  open ? colors.border : 'transparent',
          border:     `1px solid ${open ? colors.borderLight : 'transparent'}`,
          transition: 'all 0.15s',
          userSelect: 'none',
        }}
        onMouseEnter={e => { e.currentTarget.style.background = colors.border }}
        onMouseLeave={e => { if (!open) e.currentTarget.style.background = 'transparent' }}
      >
        <div style={{
          width:      8, height: 8, borderRadius: '50%',
          background: dotColor,
          boxShadow:  onlineCount > 0 && !noKeyMode ? `0 0 6px ${dotColor}` : 'none',
        }} />
        <span style={{ fontSize: 11, color: colors.textMuted, fontWeight: 500 }}>
          {noKeyMode ? 'No API Key' : `Models ${onlineCount}/${total}`}
        </span>
      </div>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position:     'absolute',
          bottom:       '100%',
          left:         0,
          width:        290,
          background:   colors.card,
          border:       `1px solid ${colors.border}`,
          borderRadius: 14,
          padding:      16,
          marginBottom: 8,
          boxShadow:    '0 -8px 32px rgba(0,0,0,0.4)',
          zIndex:       200,
        }} className="fadeIn">

          {/* Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: noKeyMode ? 10 : 14 }}>
            <span style={{ fontSize: 13, fontWeight: 700, fontFamily: "'Syne',sans-serif" }}>
              Model Status
            </span>
            <button
              onClick={check}
              disabled={checking}
              style={{
                fontSize: 11, color: colors.accent, background: 'none', border: 'none',
                cursor: checking ? 'not-allowed' : 'pointer', opacity: checking ? 0.5 : 1,
              }}
            >
              {checking ? 'Checking…' : 'Refresh'}
            </button>
          </div>

          {/* No-key warning banner */}
          {noKeyMode && (
            <div style={{
              background:   'rgba(249,115,22,0.12)',
              border:       '1px solid rgba(249,115,22,0.3)',
              borderRadius: 8,
              padding:      '8px 10px',
              marginBottom: 12,
              fontSize:     11,
              color:        '#F97316',
              lineHeight:   1.5,
            }}>
              ⚠️ <strong>HF_API_KEY not set</strong> — AI features are disabled.<br />
              Run: <code style={{ background: 'rgba(0,0,0,0.3)', padding: '1px 4px', borderRadius: 3 }}>export HF_API_KEY=hf_xxx</code> then restart.
            </div>
          )}

          {/* Model rows */}
          {Object.entries(MODEL_LABELS).map(([key, { label, sub }]) => {
            const s   = statuses[key]
            const dot = STATUS_DOT[s?.status ?? 'unknown']
            return (
              <div key={key} style={{
                display:      'flex',
                alignItems:   'center',
                gap:          10,
                padding:      '8px 0',
                borderBottom: `1px solid ${colors.border}`,
              }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: dot.color, flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: colors.text }}>{label}</div>
                  <div style={{ fontSize: 10, color: colors.textMuted, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sub}</div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <span style={{ fontSize: 10, fontWeight: 600, color: dot.color }}>{dot.label}</span>
                  {s?.latency != null && (
                    <span style={{ fontSize: 10, color: colors.textMuted }}>{s.latency}ms</span>
                  )}
                </div>
              </div>
            )
          })}

          <div style={{ marginTop: 12, fontSize: 11, color: colors.textMuted, lineHeight: 1.5 }}>
            Models served via Hugging Face Inference API.{' '}
            <a href="https://huggingface.co/settings/tokens" target="_blank" rel="noopener noreferrer"
              style={{ color: colors.accent }}>
              Get API key →
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
