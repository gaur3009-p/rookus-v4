import { useState, useEffect } from 'react'
import DB from '@/lib/db'
import { generateStrategy, generateCreatives, scoreCreativesBatch } from '@/lib/ai'
import { strategyPrompt, creativesPrompt } from '@/lib/prompts'
import { colors, gradients, PLATFORMS, OBJECTIVES, CREATIVE_TYPES } from '@/lib/design'
import { Card, Btn, Badge, Input, Select, Label, ProgressBar, Spinner } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

const STEPS = ['Brief', 'Strategy', 'Creatives', 'Preview']

/* ── AI error helper ──────────────────────────────────────────────── */
function AiError({ error, onRetry, loading }) {
  if (!error) return null
  const isNoKey   = error.includes('HF_API_KEY') || error.includes('503')
  const isLoading = error.includes('503') || error.includes('loading')
  return (
    <div style={{
      background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
      borderRadius: 12, padding: '18px 20px', marginBottom: 24,
    }}>
      <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:8 }}>
        <Icons.AlertCircle size={16} style={{ color:'#EF4444', flexShrink:0 }}/>
        <span style={{ fontSize:14, fontWeight:700, color:'#EF4444' }}>
          {isNoKey ? 'API Key Missing' : isLoading ? 'Model Still Loading' : 'AI Generation Failed'}
        </span>
      </div>
      <p style={{ fontSize:13, color:colors.textMuted, lineHeight:1.6, marginBottom:14 }}>
        {isNoKey
          ? 'No HF_API_KEY found. Run: export HF_API_KEY=hf_your_token in your terminal, then restart npm run dev.'
          : isLoading
          ? 'The model is cold-starting on Hugging Face (can take 20–40s on the free tier). Click retry in a moment.'
          : `Error: ${error.slice(0, 300)}`
        }
      </p>
      <Btn size="sm" onClick={onRetry} loading={loading} style={{ background:'rgba(239,68,68,0.15)', borderColor:'rgba(239,68,68,0.3)', color:'#EF4444' }}>
        <Icons.RefreshCw size={12}/> Retry
      </Btn>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════
   STEP 1 – Brief
════════════════════════════════════════════════════════════════════ */
function StepBrief({ data, update, brands, onNext, onBrandSetup }) {
  const toggle = p => {
    const pl = data.platforms || []
    update({ platforms: pl.includes(p) ? pl.filter(x => x !== p) : [...pl, p] })
  }

  // Brand is optional for AI — but campaign name, product, audience, platforms are required
  const valid = data.name && data.product_service && data.target_segment && data.platforms?.length > 0

  return (
    <div>
      <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:22, marginBottom:4 }}>Campaign Brief</h2>
      <p style={{ color:colors.textMuted, marginBottom:28 }}>Tell us about your campaign goals and target audience</p>

      {/* No brand warning — non-blocking, shows shortcut */}
      {brands.length === 0 && (
        <div style={{
          background: colors.accentGold+'11', border: `1px solid ${colors.accentGold}33`,
          borderRadius: 12, padding: '14px 20px', marginBottom: 24,
          display:'flex', alignItems:'center', justifyContent:'space-between', gap:16,
        }}>
          <div>
            <p style={{ color:colors.accentGold, fontWeight:600, fontSize:13, marginBottom:2 }}>No Brand Profile Found</p>
            <p style={{ fontSize:12, color:colors.textMuted }}>AI results will be more generic without brand context — or set one up first.</p>
          </div>
          <Btn size="sm" variant="ghost" onClick={onBrandSetup}
            style={{ borderColor:colors.accentGold+'66', color:colors.accentGold, whiteSpace:'nowrap', flexShrink:0 }}>
            <Icons.Settings size={12}/> Set Up Brand
          </Btn>
        </div>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 24px' }}>
        {brands.length > 0 && (
          <div style={{ marginBottom:20 }}>
            <Label>Brand (optional)</Label>
            <Select value={data.brand_id || ''} onChange={v => update({ brand_id:v })}
              options={[{ value:'', label:'No brand / generic' }, ...brands.map(b => ({ value:b.id, label:`${b.name} — ${b.industry}` }))]}
            />
          </div>
        )}
        <div style={{ marginBottom:20 }}>
          <Label>Campaign Name *</Label>
          <Input value={data.name || ''} onChange={e => update({ name:e.target.value })} placeholder="e.g. Summer Launch 2025"/>
        </div>
        <div style={{ marginBottom:20, gridColumn:'1 / -1' }}>
          <Label>Product / Service *</Label>
          <Input value={data.product_service || ''} onChange={e => update({ product_service:e.target.value })} placeholder="Describe what you're promoting…" rows={3}/>
        </div>
        <div style={{ marginBottom:20 }}>
          <Label>Campaign Objective *</Label>
          <Select value={data.objective || 'awareness'} onChange={v => update({ objective:v })} options={OBJECTIVES}/>
        </div>
        <div style={{ marginBottom:20 }}>
          <Label>Budget ($)</Label>
          <Input type="number" value={data.budget || ''} onChange={e => update({ budget: parseFloat(e.target.value) || 0 })} placeholder="5000"/>
        </div>
        <div style={{ marginBottom:20, gridColumn:'1 / -1' }}>
          <Label>Target Audience *</Label>
          <Input value={data.target_segment || ''} onChange={e => update({ target_segment:e.target.value })} placeholder="e.g. Women 25–40, health-conscious, urban, interested in fitness apps…" rows={3}/>
        </div>
        <div style={{ marginBottom:20 }}>
          <Label>Duration (days)</Label>
          <Input type="number" value={data.duration_days || ''} onChange={e => update({ duration_days: parseInt(e.target.value) || 30 })} placeholder="30" style={{ maxWidth:160 }}/>
        </div>
      </div>

      <div style={{ marginBottom:20 }}>
        <Label>Platforms * (select at least one)</Label>
        <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
          {PLATFORMS.map(p => {
            const sel = data.platforms?.includes(p)
            return (
              <div key={p} onClick={() => toggle(p)} style={{
                padding:'8px 16px', borderRadius:20, cursor:'pointer',
                border:`2px solid ${sel ? colors.accent : colors.border}`,
                background: sel ? colors.accent+'22' : 'transparent',
                color: sel ? colors.accent : colors.textMuted,
                fontSize:13, fontWeight:600, transition:'all 0.15s',
              }}>{p}</div>
            )
          })}
        </div>
      </div>

      <div style={{ display:'flex', justifyContent:'flex-end', borderTop:`1px solid ${colors.border}`, paddingTop:24 }}>
        <Btn onClick={onNext} disabled={!valid}>
          Continue to Strategy <Icons.ArrowRight size={14}/>
        </Btn>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════
   STEP 2 – Strategy
════════════════════════════════════════════════════════════════════ */
function StepStrategy({ data, update, brand, onNext, onBack }) {
  const [strategy, setStrategy] = useState(data.strategy || null)
  const [loading,  setLoading]  = useState(!data.strategy)
  const [error,    setError]    = useState(null)
  const [custom,   setCustom]   = useState('')

  const generate = async (instructions = '') => {
    setLoading(true)
    setError(null)
    try {
      const result = await generateStrategy(strategyPrompt(data, brand, instructions))
      if (!result) throw new Error('Model returned empty JSON. Try regenerating.')
      setStrategy(result)
      update({ strategy: result })
    } catch (e) {
      console.error('Strategy gen error:', e)
      setError(e.message || 'Unknown error')
    }
    setLoading(false)
  }

  useEffect(() => { if (!data.strategy) generate() }, [])

  return (
    <div>
      <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:22, marginBottom:4 }}>Campaign Strategy</h2>
      <p style={{ color:colors.textMuted, marginBottom:28 }}>AI-powered strategic recommendations tailored to your goals</p>

      <AiError error={error} onRetry={() => generate(custom)} loading={loading}/>

      {loading && !error && (
        <div style={{ textAlign:'center', padding:'60px 0' }}>
          <div style={{ width:64, height:64, borderRadius:'50%', background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }} className="pulse">
            <Icons.Sparkles size={28} style={{ color:'#fff' }}/>
          </div>
          <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700 }}>Analyzing your campaign…</h3>
          <p style={{ color:colors.textMuted, marginTop:8 }}>Model may be cold-starting — first response can take 20–40s</p>
        </div>
      )}

      {!loading && strategy && (
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
          <Card style={{ background:'linear-gradient(135deg,#1A0A2E,#0D0D1A)', borderColor:colors.accent+'44' }}>
            <div style={{ fontSize:11, color:colors.accent, letterSpacing:'0.1em', fontWeight:700, marginBottom:8 }}>KEY MESSAGE</div>
            <p style={{ fontSize:18, fontWeight:600, lineHeight:1.5, fontStyle:'italic' }}>"{strategy.key_message}"</p>
          </Card>

          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:12 }}>
            {[
              { label:'TONE',        value: strategy.tone,              color: colors.accentHot },
              { label:'PRIMARY CTA', value: `"${strategy.cta}"`,        color: colors.accent    },
              { label:'POST FREQ',   value: strategy.posting_frequency, color: colors.green     },
            ].map(({ label, value, color }) => (
              <Card key={label}>
                <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:8 }}>{label}</div>
                <span style={{ fontWeight:600, fontSize:14, color }}>{value}</span>
              </Card>
            ))}
          </div>

          {strategy.content_pillars?.length > 0 && (
            <Card>
              <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:12 }}>CONTENT PILLARS</div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                {strategy.content_pillars.map((p, i) => (
                  <div key={i} style={{ display:'flex', gap:10, alignItems:'flex-start' }}>
                    <div style={{ width:24, height:24, borderRadius:6, background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'#fff', flexShrink:0 }}>{i+1}</div>
                    <p style={{ fontSize:13, color:colors.textDim }}>{p}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {strategy.platform_tactics && Object.keys(strategy.platform_tactics).length > 0 && (
            <Card>
              <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:12 }}>PLATFORM TACTICS</div>
              {Object.entries(strategy.platform_tactics).map(([pl, t]) => (
                <div key={pl} style={{ background:colors.bg, borderRadius:8, padding:'10px 14px', marginBottom:8 }}>
                  <span style={{ color:colors.accent, fontWeight:600, fontSize:12, textTransform:'capitalize' }}>{pl}</span>
                  <p style={{ fontSize:13, color:colors.textDim, marginTop:4 }}>{typeof t === 'string' ? t : JSON.stringify(t)}</p>
                </div>
              ))}
            </Card>
          )}

          {strategy.hook_angles?.length > 0 && (
            <Card>
              <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:10 }}>HOOK ANGLES</div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                {strategy.hook_angles.map((h, i) => <Badge key={i} color={colors.blue}>{h}</Badge>)}
              </div>
            </Card>
          )}

          {strategy.success_metrics?.length > 0 && (
            <Card>
              <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:10 }}>SUCCESS METRICS</div>
              <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
                {strategy.success_metrics.map((m, i) => <Badge key={i} color={colors.green}>{m}</Badge>)}
              </div>
            </Card>
          )}

          <Card style={{ borderStyle:'dashed', borderColor:colors.borderLight }}>
            <Label>Refine the strategy</Label>
            <Input value={custom} onChange={e => setCustom(e.target.value)} placeholder="Add specific requirements or adjustments…" rows={2} style={{ marginBottom:12 }}/>
            <Btn variant="ghost" onClick={() => generate(custom)} loading={loading}>
              <Icons.RefreshCw size={14}/> Regenerate Strategy
            </Btn>
          </Card>
        </div>
      )}

      <div style={{ display:'flex', justifyContent:'space-between', borderTop:`1px solid ${colors.border}`, paddingTop:24, marginTop:24 }}>
        <Btn variant="ghost" onClick={onBack}><Icons.ArrowLeft size={14}/> Back</Btn>
        <Btn onClick={onNext} disabled={!strategy || loading}>Generate Creatives <Icons.ArrowRight size={14}/></Btn>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════
   STEP 3 – Creatives
════════════════════════════════════════════════════════════════════ */
function StepCreatives({ data, update, onNext, onBack }) {
  const [creatives, setCreatives] = useState(data.creatives || [])
  const [loading,   setLoading]   = useState(!data.creatives?.length)
  const [error,     setError]     = useState(null)
  const [activeTab, setActiveTab] = useState('ad_copy')
  const [copied,    setCopied]    = useState(null)

  const generateAll = async () => {
    setLoading(true)
    setError(null)
    const all = []
    try {
      for (const ct of CREATIVE_TYPES) {
        const result = await generateCreatives(creativesPrompt(data, ct.label, ct.count))
        const rawCreatives = result?.creatives || []

        const texts  = rawCreatives.map(c => c.content)
        const scores = await scoreCreativesBatch(texts)

        rawCreatives.forEach((c, i) => {
          all.push({
            type:              ct.type,
            content:           c.content,
            variant:           c.variant,
            angle:             c.angle,
            platform_fit:      c.platform_fit,
            word_count:        c.word_count || c.content?.split(' ').length || 0,
            performance_score: scores[i],
            platform:          'universal',
            tone:              data.strategy?.tone,
          })
        })
      }
      if (all.length === 0) throw new Error('Model returned no creatives. Try regenerating.')
      setCreatives(all)
      update({ creatives: all })
    } catch (e) {
      console.error('Creatives gen error:', e)
      setError(e.message || 'Unknown error')
    }
    setLoading(false)
  }

  const regenerateTab = async () => {
    setLoading(true)
    setError(null)
    const ct = CREATIVE_TYPES.find(c => c.type === activeTab)
    try {
      const result  = await generateCreatives(creativesPrompt(data, ct.label, ct.count))
      const rawNew  = result?.creatives || []
      if (rawNew.length === 0) throw new Error('Empty response from model. Try again.')
      const scores  = await scoreCreativesBatch(rawNew.map(c => c.content))
      const newOnes = rawNew.map((c, i) => ({
        type: activeTab, content: c.content, variant: c.variant,
        angle: c.angle, platform_fit: c.platform_fit,
        performance_score: scores[i], platform: 'universal',
      }))
      const updated = [...creatives.filter(c => c.type !== activeTab), ...newOnes]
      setCreatives(updated)
      update({ creatives: updated })
    } catch (e) {
      console.error('Regen error:', e)
      setError(e.message || 'Unknown error')
    }
    setLoading(false)
  }

  useEffect(() => { if (!data.creatives?.length) generateAll() }, [])

  const copy = async (text, id) => {
    await navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const byType = type => creatives.filter(c => c.type === type)
  const typeColor = { ad_copy:colors.accent, caption:colors.accentHot, headline:colors.blue, cta:colors.green, email:colors.accentGold }

  return (
    <div>
      <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:22, marginBottom:4 }}>Creative Content</h2>
      <p style={{ color:colors.textMuted, marginBottom:28 }}>AI-generated copy variations for your campaign</p>

      <AiError error={error} onRetry={creatives.length > 0 ? regenerateTab : generateAll} loading={loading}/>

      {loading && !error ? (
        <div style={{ textAlign:'center', padding:'60px 0' }}>
          <div style={{ width:64, height:64, borderRadius:'50%', background:gradients.green, display:'flex', alignItems:'center', justifyContent:'center', margin:'0 auto 16px' }} className="pulse">
            <Icons.FileText size={28} style={{ color:'#fff' }}/>
          </div>
          <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700 }}>Writing creative content…</h3>
          <p style={{ color:colors.textMuted, marginTop:8 }}>
            Generating {CREATIVE_TYPES.reduce((s,c) => s + c.count, 0)}+ variations across all content types
          </p>
          <p style={{ color:colors.textMuted, fontSize:12, marginTop:4 }}>Model may cold-start — this can take 30–60s</p>
        </div>
      ) : creatives.length > 0 && (
        <div>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
            <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
              {CREATIVE_TYPES.map(ct => (
                <div key={ct.type} onClick={() => setActiveTab(ct.type)} style={{
                  padding:'8px 14px', borderRadius:20, cursor:'pointer', fontSize:13, fontWeight:600,
                  background: activeTab === ct.type ? typeColor[ct.type] : colors.bg,
                  color:      activeTab === ct.type ? '#fff' : colors.textMuted,
                  border:     `1px solid ${activeTab === ct.type ? typeColor[ct.type] : colors.border}`,
                  transition: 'all 0.15s',
                }}>
                  {ct.label} ({byType(ct.type).length})
                </div>
              ))}
            </div>
            <Btn variant="ghost" size="sm" onClick={regenerateTab} loading={loading}>
              <Icons.RefreshCw size={12}/> Regenerate
            </Btn>
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {byType(activeTab).map((c, i) => (
              <Card key={i} style={{ padding:20 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:12 }}>
                  <div style={{ display:'flex', gap:8 }}>
                    <Badge color={typeColor[c.type] || colors.accent}>{c.variant || `V${i+1}`}</Badge>
                    {c.angle && <Badge color={colors.blue}>{c.angle}</Badge>}
                  </div>
                  <Btn variant="ghost" size="sm" onClick={() => copy(c.content, i)}>
                    {copied === i ? <Icons.Check size={13} style={{ color:colors.green }}/> : <Icons.Copy size={13}/>}
                  </Btn>
                </div>
                <div style={{ background:colors.bg, borderRadius:10, padding:'14px 16px', marginBottom:12, border:`1px solid ${colors.border}` }}>
                  <p style={{ fontSize:14, lineHeight:1.75, whiteSpace:'pre-wrap' }}>{c.content}</p>
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                  <span style={{ fontSize:12, color:colors.textMuted, whiteSpace:'nowrap' }}>AI Score</span>
                  <ProgressBar value={c.performance_score} color={c.performance_score >= 80 ? colors.green : typeColor[c.type]}/>
                  <span style={{ fontSize:12, fontWeight:700, color: c.performance_score >= 80 ? colors.green : typeColor[c.type], minWidth:36 }}>
                    {c.performance_score}/100
                  </span>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div style={{ display:'flex', justifyContent:'space-between', borderTop:`1px solid ${colors.border}`, paddingTop:24, marginTop:24 }}>
        <Btn variant="ghost" onClick={onBack}><Icons.ArrowLeft size={14}/> Back</Btn>
        <Btn onClick={onNext} disabled={creatives.length === 0 || loading}>Preview Campaign <Icons.ArrowRight size={14}/></Btn>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════
   STEP 4 – Preview
════════════════════════════════════════════════════════════════════ */
function StepPreview({ data, brand, onBack, onDeploy, deploying }) {
  return (
    <div>
      <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:22, marginBottom:4 }}>Campaign Preview</h2>
      <p style={{ color:colors.textMuted, marginBottom:28 }}>Review everything before saving your campaign</p>

      <Card style={{ background:'linear-gradient(135deg,#1A0A2E,#0D0D1A)', borderColor:colors.accent+'44', marginBottom:20 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:16 }}>
          <div>
            <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20, marginBottom:8 }}>{data.name}</h3>
            {brand && <Badge color={colors.accent}>{brand.name}</Badge>}
          </div>
          <Badge color={colors.green}>✓ Ready to Deploy</Badge>
        </div>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16 }}>
          {[
            { label:'Objective', value: data.objective },
            { label:'Budget',    value: `$${(data.budget||0).toLocaleString()}` },
            { label:'Duration',  value: `${data.duration_days} days` },
            { label:'Platforms', value: `${data.platforms?.length} channels` },
          ].map(({ label, value }) => (
            <div key={label}>
              <div style={{ fontSize:11, color:colors.textMuted, marginBottom:4 }}>{label}</div>
              <div style={{ fontWeight:700, fontSize:14, textTransform:'capitalize' }}>{value}</div>
            </div>
          ))}
        </div>
      </Card>

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:20 }}>
        <Card>
          <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:12 }}>PLATFORMS</div>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            {data.platforms?.map(p => <Badge key={p} color={colors.blue}>{p}</Badge>)}
          </div>
        </Card>
        <Card>
          <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:12 }}>CONTENT READY</div>
          <div style={{ display:'flex', gap:20 }}>
            {[
              { label:'Creatives',  value: data.creatives?.length || 0,                                          color: colors.accent },
              { label:'High Score', value: data.creatives?.filter(c => c.performance_score >= 80).length || 0,   color: colors.green  },
              { label:'Platforms',  value: data.platforms?.length || 0,                                          color: colors.blue   },
            ].map(({ label, value, color }) => (
              <div key={label} style={{ textAlign:'center' }}>
                <div style={{ fontSize:28, fontWeight:800, color }}>{value}</div>
                <div style={{ fontSize:11, color:colors.textMuted }}>{label}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {data.strategy && (
        <Card style={{ marginBottom:20 }}>
          <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:12 }}>STRATEGY OVERVIEW</div>
          <p style={{ fontSize:15, fontStyle:'italic', color:colors.textDim, marginBottom:12 }}>"{data.strategy.key_message}"</p>
          <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
            {data.strategy.content_pillars?.map((p,i) => <Badge key={i} color={colors.textMuted}>{p}</Badge>)}
          </div>
        </Card>
      )}

      {data.creatives?.[0] && (
        <Card style={{ marginBottom:20 }}>
          <div style={{ fontSize:11, color:colors.textMuted, letterSpacing:'0.08em', marginBottom:12 }}>SAMPLE CONTENT</div>
          <div style={{ background:colors.bg, borderRadius:10, padding:16, border:`1px solid ${colors.border}` }}>
            <div style={{ display:'flex', gap:8, marginBottom:10 }}>
              <Badge color={colors.accent}>{data.creatives[0].type?.replace('_',' ')}</Badge>
              <Badge color={colors.accentHot}>{data.creatives[0].variant}</Badge>
            </div>
            <p style={{ fontSize:14, lineHeight:1.75 }}>{data.creatives[0].content}</p>
          </div>
        </Card>
      )}

      <div style={{ display:'flex', justifyContent:'space-between', borderTop:`1px solid ${colors.border}`, paddingTop:24 }}>
        <Btn variant="ghost" onClick={onBack}><Icons.ArrowLeft size={14}/> Back</Btn>
        <Btn onClick={onDeploy} loading={deploying} size="lg">
          <Icons.Rocket size={16}/> {deploying ? 'Saving…' : 'Save & Deploy Campaign'}
        </Btn>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════
   Main CampaignBuilder page
════════════════════════════════════════════════════════════════════ */
const EMPTY = {
  brand_id:'', name:'', product_service:'', objective:'awareness',
  target_segment:'', budget:0, duration_days:30, platforms:[],
  strategy:null, creatives:[],
}

export default function CampaignBuilder({ setPage }) {
  const [step,      setStep]      = useState(0)
  const [data,      setData]      = useState(EMPTY)
  const [deploying, setDeploying] = useState(false)
  const brands = DB.getList('brands') || []
  const brand  = brands.find(b => b.id === data.brand_id)
  const update = u => setData(d => ({ ...d, ...u }))

  const deploy = async () => {
    setDeploying(true)
    await new Promise(r => setTimeout(r, 400))
    const campaign = DB.push('campaigns', {
      brand_id:data.brand_id, name:data.name, product_service:data.product_service,
      objective:data.objective, target_segment:data.target_segment, budget:data.budget,
      duration_days:data.duration_days, platforms:data.platforms,
      strategy:data.strategy, status:'in_progress',
    })
    data.creatives.forEach(c => DB.push('creatives', { campaign_id:campaign.id, ...c }))
    setDeploying(false)
    setPage('campaigns')
  }

  const progress = ((step + 1) / STEPS.length) * 100

  return (
    <div className="fadeIn">
      <div style={{ marginBottom:28 }}>
        <h1 style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:28 }}>Campaign Builder</h1>
        <p style={{ color:colors.textMuted, marginTop:4 }}>Build a complete AI-powered campaign from scratch</p>
      </div>

      {/* Progress tracker */}
      <Card style={{ marginBottom:28, padding:20 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
          <span style={{ fontSize:13, fontWeight:600, color:colors.textDim }}>Step {step+1} of {STEPS.length}: {STEPS[step]}</span>
          <span style={{ fontSize:12, color:colors.textMuted }}>{Math.round(progress)}% complete</span>
        </div>
        <ProgressBar value={progress}/>
        <div style={{ display:'flex', justifyContent:'space-between', marginTop:16 }}>
          {STEPS.map((s, i) => (
            <div key={s} style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>
              <div style={{
                width:28, height:28, borderRadius:'50%',
                display:'flex', alignItems:'center', justifyContent:'center',
                fontSize:12, fontWeight:700,
                background: i < step ? colors.green : i === step ? colors.accent : colors.border,
                color: i <= step ? '#fff' : colors.textMuted,
                transition: 'all 0.3s',
              }}>
                {i < step ? <Icons.Check size={14}/> : i+1}
              </div>
              <span style={{ fontSize:11, color: i === step ? colors.accent : colors.textMuted, fontWeight: i === step ? 600 : 400 }}>{s}</span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        {step === 0 && <StepBrief     data={data} update={update} brands={brands} onNext={() => setStep(1)} onBrandSetup={() => setPage('brand')}/>}
        {step === 1 && <StepStrategy  data={data} update={update} brand={brand}   onNext={() => setStep(2)} onBack={() => setStep(0)}/>}
        {step === 2 && <StepCreatives data={data} update={update}                  onNext={() => setStep(3)} onBack={() => setStep(1)}/>}
        {step === 3 && <StepPreview   data={data} brand={brand}                    onBack={() => setStep(2)} onDeploy={deploy} deploying={deploying}/>}
      </Card>
    </div>
  )
}
