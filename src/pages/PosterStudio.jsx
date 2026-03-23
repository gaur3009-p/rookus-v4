/**
 * Poster Studio — AI-powered marketing image generation
 * Uses Pollinations AI (free SDXL-based, no API key needed)
 */
import { useState } from 'react'
import DB from '@/lib/db'
import { generatePoster, generatePosterVariants } from '@/lib/ai'
import { colors, gradients, PLATFORMS } from '@/lib/design'
import { Card, Btn, Badge, Input, Select, Label, PageHeader, Spinner } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

const STYLES = [
  { value:'modern',     label:'Modern',      desc:'Clean, minimal, geometric' },
  { value:'bold',       label:'Bold',        desc:'High contrast, typographic' },
  { value:'minimalist', label:'Minimalist',  desc:'Ultra-clean, white space'   },
  { value:'luxury',     label:'Luxury',      desc:'Premium, gold accents'      },
  { value:'playful',    label:'Playful',     desc:'Fun, colorful, energetic'   },
  { value:'cinematic',  label:'Cinematic',   desc:'Dramatic, photorealistic'   },
]

const TONES = ['professional','friendly','bold','playful','sophisticated','inspirational']

export default function PosterStudio() {
  const brands = DB.getList('brands') || []
  const campaigns = DB.getList('campaigns') || []

  const [form, setForm] = useState({
    campaignId:     '',
    brandId:        '',
    campaignName:   '',
    productService: '',
    keyMessage:     '',
    tone:           'professional',
    platform:       'instagram',
    style:          'modern',
    customColors:   '',
  })

  const [posters,    setPosters]    = useState([])
  const [generating, setGenerating] = useState(false)
  const [genIndex,   setGenIndex]   = useState(null)
  const [genVariants,setGenVariants]= useState(false)
  const [error,      setError]      = useState('')

  // Auto-fill from campaign
  const handleCampaignSelect = id => {
    const c = campaigns.find(x => x.id === id)
    if (!c) return
    const brand = brands.find(b => b.id === c.brand_id)
    setForm(f => ({
      ...f,
      campaignId:     id,
      brandId:        c.brand_id,
      campaignName:   c.name,
      productService: c.product_service || '',
      keyMessage:     c.strategy?.key_message || '',
      tone:           c.strategy?.tone || 'professional',
      customColors:   brand?.color_palette?.join(', ') || '',
    }))
  }

  const generate = async () => {
    setGenerating(true)
    setError('')
    try {
      const brand = brands.find(b => b.id === form.brandId)
      const result = await generatePoster({
        campaignName:   form.campaignName,
        productService: form.productService,
        keyMessage:     form.keyMessage,
        tone:           form.tone,
        platform:       form.platform,
        style:          form.style,
        colors:         form.customColors.split(',').map(c => c.trim()).filter(Boolean),
      })
      setPosters(prev => [{ ...result, platform: form.platform, style: form.style, ts: Date.now() }, ...prev])
    } catch (e) {
      console.error(e)
      setError('Generation failed. Make sure the proxy is running (npm run dev).')
    }
    setGenerating(false)
  }

  const generateAll = async () => {
    if (!form.campaignId && !form.campaignName) return
    setGenVariants(true)
    setError('')
    try {
      const brand    = brands.find(b => b.id === form.brandId)
      const campaign = {
        name:            form.campaignName,
        product_service: form.productService,
        strategy:        { key_message: form.keyMessage, tone: form.tone },
        platforms:       PLATFORMS.slice(0, 3),
        brand,
      }

      const results = await generatePosterVariants(campaign, ({ done, total, platform }) => {
        setGenIndex({ done, total, platform })
      })

      setPosters(prev => [...results.map(r => ({ ...r, ts: Date.now() })), ...prev])
    } catch (e) {
      console.error(e)
      setError('Batch generation failed.')
    }
    setGenIndex(null)
    setGenVariants(false)
  }

  const download = async (url, name) => {
    try {
      const res  = await fetch(url)
      const blob = await res.blob()
      const a    = document.createElement('a')
      a.href     = URL.createObjectURL(blob)
      a.download = `${name || 'rookus-poster'}.jpg`
      a.click()
    } catch {
      window.open(url, '_blank')
    }
  }

  const dimLabel = platform => ({
    instagram:'1080×1080', facebook:'1200×630', linkedin:'1200×627',
    twitter:'1200×675', tiktok:'1080×1920', email:'600×200',
  })[platform] || '1080×1080'

  return (
    <div className="fadeIn">
      <PageHeader title="Poster Studio" subtitle="AI-generated marketing visuals powered by Flux SDXL — free, no image API key needed"/>

      <div style={{ display:'grid', gridTemplateColumns:'340px 1fr', gap:24 }}>

        {/* ── Controls panel ───────────────────────────────────────── */}
        <div style={{ display:'flex', flexDirection:'column', gap:16 }}>

          {/* Quick-fill from campaign */}
          {campaigns.length > 0 && (
            <Card style={{ padding:16 }}>
              <Label>Auto-fill from Campaign</Label>
              <Select
                value={form.campaignId}
                onChange={handleCampaignSelect}
                options={[
                  { value:'', label:'Select a campaign…' },
                  ...campaigns.map(c => ({ value:c.id, label:c.name })),
                ]}
              />
            </Card>
          )}

          <Card style={{ padding:20 }}>
            <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:15, marginBottom:16 }}>Poster Settings</h3>

            <div style={{ marginBottom:14 }}>
              <Label>Campaign / Product *</Label>
              <Input value={form.campaignName} onChange={e => setForm(f => ({ ...f, campaignName: e.target.value }))}
                placeholder="e.g. Summer Collection Launch" />
            </div>

            <div style={{ marginBottom:14 }}>
              <Label>Product / Service</Label>
              <Input value={form.productService} onChange={e => setForm(f => ({ ...f, productService: e.target.value }))}
                placeholder="Describe what you're advertising" rows={2} />
            </div>

            <div style={{ marginBottom:14 }}>
              <Label>Key Message</Label>
              <Input value={form.keyMessage} onChange={e => setForm(f => ({ ...f, keyMessage: e.target.value }))}
                placeholder="e.g. Feel confident every day" />
            </div>

            <div style={{ marginBottom:14 }}>
              <Label>Platform</Label>
              <Select value={form.platform} onChange={v => setForm(f => ({ ...f, platform: v }))}
                options={PLATFORMS.map(p => ({ value:p.toLowerCase(), label:`${p} (${dimLabel(p.toLowerCase())})` }))} />
            </div>

            <div style={{ marginBottom:14 }}>
              <Label>Visual Style</Label>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                {STYLES.map(s => (
                  <div key={s.value} onClick={() => setForm(f => ({ ...f, style: s.value }))} style={{
                    padding:'8px 10px', borderRadius:8, cursor:'pointer',
                    background: form.style === s.value ? colors.accent+'22' : colors.bg,
                    border:`1px solid ${form.style === s.value ? colors.accent : colors.border}`,
                    transition:'all 0.15s',
                  }}>
                    <div style={{ fontSize:12, fontWeight:700, color: form.style === s.value ? colors.accent : colors.text }}>{s.label}</div>
                    <div style={{ fontSize:10, color:colors.textMuted }}>{s.desc}</div>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ marginBottom:14 }}>
              <Label>Tone</Label>
              <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                {TONES.map(t => (
                  <div key={t} onClick={() => setForm(f => ({ ...f, tone: t }))} style={{
                    padding:'4px 10px', borderRadius:20, cursor:'pointer', fontSize:12, fontWeight:600,
                    background: form.tone === t ? colors.accentHot : 'transparent',
                    color:      form.tone === t ? '#fff' : colors.textMuted,
                    border:     `1px solid ${form.tone === t ? colors.accentHot : colors.border}`,
                    textTransform:'capitalize',
                  }}>{t}</div>
                ))}
              </div>
            </div>

            <div style={{ marginBottom:20 }}>
              <Label>Brand Colors (comma-separated)</Label>
              <Input value={form.customColors} onChange={e => setForm(f => ({ ...f, customColors: e.target.value }))}
                placeholder="e.g. deep purple, gold, white" />
            </div>

            {error && (
              <div style={{ background:colors.red+'15', border:`1px solid ${colors.red}33`, borderRadius:8, padding:'10px 14px', marginBottom:12, fontSize:12, color:colors.red }}>
                {error}
              </div>
            )}

            <Btn onClick={generate} loading={generating} disabled={!form.campaignName || generating || genVariants}
              style={{ width:'100%', justifyContent:'center', marginBottom:8 }}>
              {generating ? '' : <Icons.Sparkles size={14}/>}
              {generating ? 'Generating…' : 'Generate Poster'}
            </Btn>

            <Btn onClick={generateAll} loading={genVariants} variant="ghost" disabled={!form.campaignName || generating || genVariants}
              style={{ width:'100%', justifyContent:'center' }}>
              {genVariants ? '' : <Icons.Plus size={14}/>}
              {genVariants
                ? (genIndex ? `Platform ${genIndex.done+1}/${genIndex.total}: ${genIndex.platform}…` : 'Starting…')
                : 'Generate All Platforms'}
            </Btn>
          </Card>

          {/* How it works */}
          <Card style={{ padding:16, background:'linear-gradient(135deg,#0D0D1A,#1A0A2E)', borderColor:colors.accent+'33' }}>
            <div style={{ fontSize:11, color:colors.accent, fontWeight:700, letterSpacing:'0.1em', marginBottom:10 }}>HOW IT WORKS</div>
            {[
              { step:'1', text:'Your prompt is enriched with brand context from the RAG store' },
              { step:'2', text:'Pollinations Flux SDXL generates a professional marketing image' },
              { step:'3', text:'Free — no image API key required, no watermarks' },
            ].map(({ step, text }) => (
              <div key={step} style={{ display:'flex', gap:10, marginBottom:8, alignItems:'flex-start' }}>
                <div style={{ width:20, height:20, borderRadius:'50%', background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', fontSize:10, fontWeight:800, color:'#fff', flexShrink:0 }}>{step}</div>
                <p style={{ fontSize:12, color:colors.textDim, lineHeight:1.5 }}>{text}</p>
              </div>
            ))}
          </Card>
        </div>

        {/* ── Generated posters grid ───────────────────────────────── */}
        <div>
          {posters.length === 0 && !generating && !genVariants ? (
            <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:400, background:colors.card, border:`2px dashed ${colors.border}`, borderRadius:16 }}>
              <Icons.Image size={56} style={{ color:colors.textMuted, marginBottom:16 }}/>
              <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:18, marginBottom:8 }}>No posters yet</h3>
              <p style={{ color:colors.textMuted, fontSize:14 }}>Fill in the settings and click Generate Poster</p>
            </div>
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:16 }}>

              {/* Loading placeholder */}
              {(generating || genVariants) && (
                <div style={{ background:colors.card, border:`1px solid ${colors.border}`, borderRadius:16, overflow:'hidden', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', minHeight:280 }} className="pulse">
                  <div style={{ width:56, height:56, borderRadius:'50%', background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center', marginBottom:16 }}>
                    <Spinner size={24} color="#fff"/>
                  </div>
                  <p style={{ fontWeight:600, fontSize:14 }}>
                    {genVariants && genIndex ? `Generating ${genIndex.platform}…` : 'Generating poster…'}
                  </p>
                  <p style={{ fontSize:12, color:colors.textMuted, marginTop:4 }}>Flux SDXL is creating your visual</p>
                </div>
              )}

              {posters.map((p, i) => (
                <div key={i} style={{ background:colors.card, border:`1px solid ${colors.border}`, borderRadius:16, overflow:'hidden' }} className="fadeIn">
                  {/* Image */}
                  <div style={{ position:'relative', paddingBottom: p.platform === 'instagram' ? '100%' : p.platform === 'tiktok' ? '177.8%' : '52.5%', background:colors.bg }}>
                    <img
                      src={p.url}
                      alt={`${p.platform} poster`}
                      style={{ position:'absolute', inset:0, width:'100%', height:'100%', objectFit:'cover' }}
                      loading="lazy"
                    />
                  </div>

                  {/* Meta */}
                  <div style={{ padding:'12px 14px' }}>
                    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                      <div style={{ display:'flex', gap:6 }}>
                        <Badge color={colors.accentHot}>{p.platform}</Badge>
                        <Badge color={colors.textMuted}>{p.style}</Badge>
                      </div>
                      <span style={{ fontSize:10, color:colors.textMuted }}>{dimLabel(p.platform)}</span>
                    </div>

                    {p.prompt && (
                      <p style={{ fontSize:11, color:colors.textMuted, lineHeight:1.4, marginBottom:10,
                        display:'-webkit-box', WebkitLineClamp:2, WebkitBoxOrient:'vertical', overflow:'hidden' }}>
                        {p.prompt}
                      </p>
                    )}

                    <div style={{ display:'flex', gap:8 }}>
                      <Btn size="sm" style={{ flex:1, justifyContent:'center' }}
                        onClick={() => download(p.url, `rookus-${p.platform}-${p.seed || i}`)}>
                        <Icons.ArrowLeft size={12} style={{ transform:'rotate(270deg)' }}/> Download
                      </Btn>
                      <Btn size="sm" variant="ghost" onClick={async () => {
                        // Regenerate same poster with new seed
                        const idx = posters.indexOf(p)
                        setGenerating(true)
                        const result = await generatePoster({ campaignName:form.campaignName, productService:form.productService, keyMessage:form.keyMessage, tone:p.tone||form.tone, platform:p.platform, style:p.style, colors:form.customColors.split(',').map(c=>c.trim()) })
                        setPosters(prev => { const n=[...prev]; n[idx]={...result, platform:p.platform, style:p.style, ts:Date.now()}; return n })
                        setGenerating(false)
                      }}>
                        <Icons.RefreshCw size={12}/>
                      </Btn>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
