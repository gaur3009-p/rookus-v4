import { useState, useRef, useEffect } from 'react'
import DB from '@/lib/db'
import { studioChat } from '@/lib/ai'
import { STUDIO_SYSTEM } from '@/lib/prompts'
import { colors, gradients } from '@/lib/design'
import { Btn, Input, Spinner } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

/* ── Simple markdown renderer (no deps) ─────────────────────────── */
function SimpleMarkdown({ text }) {
  return (
    <div style={{ fontSize:14, lineHeight:1.75 }}>
      {text.split('\n').map((line, i) => {
        if (!line.trim())  return <div key={i} style={{ height:8 }} />
        if (line.startsWith('### ')) return <h4 key={i} style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14, margin:'12px 0 4px', color:colors.text }}>{line.slice(4)}</h4>
        if (line.startsWith('## '))  return <h3 key={i} style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16, margin:'14px 0 6px' }}>{line.slice(3)}</h3>
        if (line.startsWith('# '))   return <h2 key={i} style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:18, margin:'16px 0 8px' }}>{line.slice(2)}</h2>
        if (line.startsWith('- '))   return <div key={i} style={{ display:'flex', gap:8, margin:'3px 0' }}><span style={{ color:colors.accent }}>•</span><span>{renderInline(line.slice(2))}</span></div>
        if (/^\d+\./.test(line))     return <div key={i} style={{ margin:'3px 0', paddingLeft:4 }}>{renderInline(line)}</div>
        return <p key={i} style={{ margin:'2px 0' }}>{renderInline(line)}</p>
      })}
    </div>
  )
}

function renderInline(text) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**')
      ? <strong key={i} style={{ color:colors.text }}>{p.slice(2,-2)}</strong>
      : p
  )
}

/* ── Error message bubble ────────────────────────────────────────── */
function ErrorBubble({ error, onRetry }) {
  const isNoKey   = error?.includes('HF_API_KEY') || error?.includes('503')
  const isLoading = error?.includes('503') || error?.includes('loading')

  return (
    <div style={{
      background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
      borderRadius: '4px 16px 16px 16px', padding: '14px 16px', maxWidth: '80%',
    }}>
      <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:8 }}>
        <Icons.AlertCircle size={14} style={{ color:'#EF4444', flexShrink:0 }}/>
        <span style={{ fontSize:13, fontWeight:600, color:'#EF4444' }}>
          {isNoKey ? 'API Key Missing' : isLoading ? 'Model Loading' : 'AI Error'}
        </span>
      </div>
      <p style={{ fontSize:13, color:colors.textMuted, lineHeight:1.5, marginBottom:10 }}>
        {isNoKey
          ? 'No HF_API_KEY found. Run: export HF_API_KEY=hf_your_token then restart npm run dev.'
          : isLoading
          ? 'The AI model is cold-starting on Hugging Face (can take 20–40s). Please retry in a moment.'
          : `Something went wrong: ${error?.slice(0,200)}`
        }
      </p>
      <Btn size="sm" variant="ghost" onClick={onRetry} style={{ borderColor:'rgba(239,68,68,0.3)', color:'#EF4444' }}>
        <Icons.RefreshCw size={12}/> Retry
      </Btn>
    </div>
  )
}

/* ── Starter suggestions ─────────────────────────────────────────── */
const SUGGESTIONS = [
  'Create a launch campaign for a sustainable fashion brand',
  'Generate 5 Instagram captions for a food delivery app',
  "What's the best strategy for a B2B SaaS awareness campaign?",
  'Give me 3 email subject A/B test ideas for an e-commerce sale',
]

export default function Studio() {
  const [conversations, setConversations] = useState(() => DB.getList('studio_convos') || [])
  const [active,    setActive]    = useState(null)
  const [messages,  setMessages]  = useState([])
  const [input,     setInput]     = useState('')
  const [loading,   setLoading]   = useState(false)
  const [lastError, setLastError] = useState(null)
  const [lastInput, setLastInput] = useState('')
  const scrollRef = useRef(null)
  const brands = DB.getList('brands') || []

  const selectConvo = c => {
    setActive(c)
    setMessages(DB.getList('studio_msgs_' + c.id) || [])
    setLastError(null)
  }

  const newConvo = () => {
    const c    = DB.push('studio_convos', { name: `Session ${conversations.length + 1}` })
    const list = DB.getList('studio_convos') || []
    setConversations(list)
    selectConvo(c)
    setMessages([])
  }

  const scrollToBottom = () =>
    setTimeout(() => scrollRef.current?.scrollIntoView({ behavior:'smooth' }), 100)

  const send = async (text) => {
    const msgText = (text || input).trim()
    if (!msgText || !active || loading) return
    setInput('')
    setLastError(null)
    setLastInput(msgText)

    const userMsg = { role:'user', content:msgText, id: Date.now() }
    const next    = [...messages, userMsg]
    setMessages(next)
    DB.push('studio_msgs_' + active.id, userMsg)
    scrollToBottom()

    setLoading(true)
    try {
      const brandCtx = brands.length > 0
        ? `\n\nUser's brand context: ${JSON.stringify(brands[0])}`
        : ''
      const history = next.map(m => ({ role: m.role, content: m.content }))
      const reply   = await studioChat(history, STUDIO_SYSTEM, brandCtx)

      if (!reply || reply.trim() === '') throw new Error('Empty response from model')

      const aiMsg = { role:'assistant', content:reply, id: Date.now() }
      const final = [...next, aiMsg]
      setMessages(final)
      DB.push('studio_msgs_' + active.id, aiMsg)
      scrollToBottom()
    } catch (e) {
      console.error('Studio send error:', e)
      setLastError(e.message || 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  const retry = () => {
    if (lastInput) send(lastInput)
  }

  return (
    <div style={{ display:'flex', height:'calc(100vh - 48px)', gap:0 }}>

      {/* ── Sidebar ─────────────────────────── */}
      <div style={{
        width:220, flexShrink:0,
        background:colors.card, border:`1px solid ${colors.border}`,
        borderRadius:'16px 0 0 16px',
        display:'flex', flexDirection:'column',
      }}>
        <div style={{ padding:16, borderBottom:`1px solid ${colors.border}` }}>
          <Btn onClick={newConvo} style={{ width:'100%', justifyContent:'center' }} size="sm">
            <Icons.Plus size={14}/> New Session
          </Btn>
        </div>
        <div style={{ flex:1, overflowY:'auto', padding:8 }}>
          {conversations.length === 0 && (
            <div style={{ textAlign:'center', padding:24, color:colors.textMuted, fontSize:13 }}>
              <Icons.MessageSquare size={28} style={{ margin:'0 auto 8px', display:'block', color:colors.border }}/>
              No sessions yet
            </div>
          )}
          {conversations.map(c => {
            const isActive = active?.id === c.id
            return (
              <div key={c.id} onClick={() => selectConvo(c)} style={{
                padding:'10px 12px', borderRadius:10, cursor:'pointer', marginBottom:4,
                background: isActive ? colors.accent+'22' : 'transparent',
                color:      isActive ? colors.accent : colors.textMuted,
                fontSize:13, fontWeight: isActive ? 600 : 400,
                border:`1px solid ${isActive ? colors.accent+'44' : 'transparent'}`,
                transition:'all 0.15s',
              }}>
                <Icons.Sparkles size={12} style={{ marginRight:6 }}/>
                {c.name}
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Main chat ───────────────────────── */}
      <div style={{
        flex:1, display:'flex', flexDirection:'column',
        background:colors.card, border:`1px solid ${colors.border}`,
        borderLeft:'none', borderRadius:'0 16px 16px 0',
      }}>
        {active ? (
          <>
            {/* Header */}
            <div style={{ padding:'16px 24px', borderBottom:`1px solid ${colors.border}`, display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ width:36, height:36, borderRadius:10, background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center' }}>
                <Icons.Sparkles size={16} style={{ color:'#fff' }}/>
              </div>
              <div>
                <div style={{ fontWeight:600, fontSize:14 }}>{active.name}</div>
                <div style={{ fontSize:11, color:colors.textMuted }}>AI Marketing Strategist • Qwen2.5-72B</div>
              </div>
            </div>

            {/* Messages */}
            <div style={{ flex:1, overflowY:'auto', padding:'24px', display:'flex', flexDirection:'column', gap:16 }}>
              {messages.length === 0 && !lastError && (
                <div style={{ textAlign:'center', padding:'32px 0' }}>
                  <div style={{ width:64, height:64, borderRadius:'50%', background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }}>
                    <Icons.Sparkles size={28} style={{ color:'#fff' }}/>
                  </div>
                  <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:20, marginBottom:8 }}>Ready to create?</h3>
                  <p style={{ color:colors.textMuted, marginBottom:24 }}>
                    Describe your campaign idea or ask for marketing advice.
                  </p>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, maxWidth:600, margin:'0 auto' }}>
                    {SUGGESTIONS.map((s, i) => (
                      <div key={i} onClick={() => setInput(s)} style={{
                        padding:12, background:colors.bg, border:`1px solid ${colors.border}`,
                        borderRadius:10, cursor:'pointer', fontSize:13, color:colors.textDim, textAlign:'left',
                        transition:'all 0.15s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = colors.accent; e.currentTarget.style.color = colors.text }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = colors.border; e.currentTarget.style.color = colors.textDim }}
                      >{s}</div>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((m, i) => (
                <div key={i} style={{ display:'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', gap:10 }} className="fadeIn">
                  {m.role === 'assistant' && (
                    <div style={{ width:28, height:28, borderRadius:8, background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, marginTop:4 }}>
                      <Icons.Zap size={12} style={{ color:'#fff' }}/>
                    </div>
                  )}
                  <div style={{
                    maxWidth:'80%', padding:'12px 16px',
                    borderRadius: m.role === 'user' ? '16px 4px 16px 16px' : '4px 16px 16px 16px',
                    background:   m.role === 'user' ? gradients.primary : colors.bg,
                    border:       m.role === 'assistant' ? `1px solid ${colors.border}` : 'none',
                    color: colors.text,
                  }}>
                    {m.role === 'user'
                      ? <p style={{ fontSize:14 }}>{m.content}</p>
                      : <SimpleMarkdown text={m.content}/>
                    }
                  </div>
                </div>
              ))}

              {loading && (
                <div style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
                  <div style={{ width:28, height:28, borderRadius:8, background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <Icons.Zap size={12} style={{ color:'#fff' }}/>
                  </div>
                  <div style={{ padding:'12px 16px', background:colors.bg, border:`1px solid ${colors.border}`, borderRadius:'4px 16px 16px 16px', display:'flex', alignItems:'center', gap:10 }}>
                    <Spinner size={14} color={colors.accent}/>
                    <span style={{ fontSize:13, color:colors.textMuted }}>Thinking… (model may be warming up)</span>
                  </div>
                </div>
              )}

              {lastError && !loading && (
                <div style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
                  <div style={{ width:28, height:28, borderRadius:8, background:'rgba(239,68,68,0.15)', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, marginTop:4 }}>
                    <Icons.AlertCircle size={12} style={{ color:'#EF4444' }}/>
                  </div>
                  <ErrorBubble error={lastError} onRetry={retry}/>
                </div>
              )}

              <div ref={scrollRef}/>
            </div>

            {/* Input */}
            <div style={{ padding:'16px 24px', borderTop:`1px solid ${colors.border}` }}>
              <div style={{ display:'flex', gap:12 }}>
                <Input
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Describe your campaign, ask for copy, strategy advice…"
                  disabled={loading}
                  style={{ flex:1 }}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && !loading && send()}
                />
                <Btn onClick={() => send()} disabled={!input.trim() || loading} loading={loading}>
                  {!loading && <Icons.Send size={14}/>}
                </Btn>
              </div>
              <p style={{ fontSize:11, color:colors.textMuted, marginTop:8, textAlign:'center' }}>
                Powered by Hugging Face Inference API · Enter to send · Models may cold-start (20–40s first reply)
              </p>
            </div>
          </>
        ) : (
          <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
            <div style={{ width:72, height:72, borderRadius:'50%', background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', marginBottom:20 }}>
              <Icons.MessageSquare size={32} style={{ color:'#fff' }}/>
            </div>
            <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:22, marginBottom:8 }}>AI Marketing Studio</h3>
            <p style={{ color:colors.textMuted, marginBottom:24 }}>Start a new session or pick an existing one</p>
            <Btn onClick={newConvo}><Icons.Plus size={14}/> New Session</Btn>
          </div>
        )}
      </div>
    </div>
  )
}
