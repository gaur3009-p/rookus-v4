/**
 * RAG Manager — ingest brand data, view vector store, test retrieval
 */
import { useState, useEffect } from 'react'
import {
  ingestBrands, ingestCampaigns, ingestKnowledgeBase,
  ingestDocument, retrieve, ragStats, VectorStore, SOURCE,
} from '@/lib/rag'
import { colors, gradients } from '@/lib/design'
import { Card, Btn, Input, Badge, Stat, ProgressBar, PageHeader } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

export default function RAGManager() {
  const [stats,    setStats]    = useState({ total: 0, bySource: {}, hasVectors: 0 })
  const [progress, setProgress] = useState(null)   // { done, total, chunk }
  const [loading,  setLoading]  = useState(null)   // which step is running
  const [query,    setQuery]    = useState('')
  const [results,  setResults]  = useState([])
  const [searching, setSearching] = useState(false)
  const [customText, setCustomText] = useState('')
  const [customSource, setCustomSource] = useState('style_guide')

  const refresh = () => setStats(ragStats())

  useEffect(() => { refresh() }, [])

  const onProgress = p => setProgress(p)

  const runIngest = async (type) => {
    setLoading(type)
    setProgress({ done: 0, total: 1, chunk: 'Starting…' })
    try {
      if (type === 'brands')   await ingestBrands(onProgress)
      if (type === 'campaigns') await ingestCampaigns(onProgress)
      if (type === 'kb')        await ingestKnowledgeBase(onProgress)
      if (type === 'custom') {
        if (!customText.trim()) return
        await ingestDocument(customText, { source: customSource, label: 'Custom' }, onProgress)
        setCustomText('')
      }
    } catch (e) { console.error('Ingest error:', e) }
    setProgress(null)
    setLoading(null)
    refresh()
  }

  const search = async () => {
    if (!query.trim()) return
    setSearching(true)
    const r = await retrieve(query, { k: 6, minScore: 0.2 })
    setResults(r)
    setSearching(false)
  }

  const clearStore = () => {
    if (!confirm('Clear the entire vector store? This cannot be undone.')) return
    VectorStore.clear()
    setResults([])
    refresh()
  }

  const sourceColors = {
    [SOURCE.BRAND]:        colors.accent,
    [SOURCE.CAMPAIGN]:     colors.blue,
    [SOURCE.CREATIVE]:     colors.green,
    [SOURCE.MARKET_INTEL]: colors.accentGold,
    [SOURCE.STYLE_GUIDE]:  colors.accentHot,
    [SOURCE.COMPETITOR]:   colors.red,
  }

  return (
    <div className="fadeIn">
      <PageHeader
        title="RAG Knowledge Base"
        subtitle="Ingest brand data and marketing knowledge to power AI-generated content"
      />

      {/* Stats row */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:28 }}>
        <Stat label="Total Chunks"        value={stats.total}           icon={Icons.FileText}  color={colors.accent}    />
        <Stat label="With Embeddings"     value={stats.hasVectors}      icon={Icons.Zap}       color={colors.green}     />
        <Stat label="Brand Chunks"        value={stats.bySource[SOURCE.BRAND] || 0}        icon={Icons.BookOpen} color={colors.blue}      />
        <Stat label="Marketing Intel"     value={stats.bySource[SOURCE.MARKET_INTEL] || 0} icon={Icons.TrendingUp} color={colors.accentGold}/>
      </div>

      {/* Progress bar */}
      {progress && (
        <Card style={{ marginBottom:20, padding:16, borderColor: colors.accent+'44' }}>
          <div style={{ display:'flex', justifyContent:'space-between', fontSize:13, marginBottom:8 }}>
            <span style={{ color:colors.textDim }}>Ingesting: <em style={{ color:colors.accent }}>{progress.chunk}…</em></span>
            <span style={{ color:colors.textMuted }}>{progress.done}/{progress.total}</span>
          </div>
          <ProgressBar value={progress.total > 0 ? (progress.done / progress.total) * 100 : 0} color={colors.accent} />
        </Card>
      )}

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20, marginBottom:20 }}>
        {/* Ingest sources */}
        <Card>
          <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16, marginBottom:16 }}>Ingest Sources</h3>

          <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
            {[
              { key:'brands',    icon: Icons.BookOpen,  label:'Brand Profiles',          sub:`${stats.bySource[SOURCE.BRAND]||0} chunks ingested`,           color: colors.accent    },
              { key:'campaigns', icon: Icons.Target,    label:'Campaigns & Creatives',   sub:`${(stats.bySource[SOURCE.CAMPAIGN]||0)+(stats.bySource[SOURCE.CREATIVE]||0)} chunks ingested`, color: colors.blue      },
              { key:'kb',        icon: Icons.TrendingUp,label:'Marketing Knowledge Base', sub:`${stats.bySource[SOURCE.MARKET_INTEL]||0}/12 facts ingested`,  color: colors.accentGold },
            ].map(({ key, icon:Ic, label, sub, color }) => (
              <div key={key} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 16px', background:colors.bg, borderRadius:10, border:`1px solid ${colors.border}` }}>
                <div style={{ display:'flex', alignItems:'center', gap:12 }}>
                  <div style={{ width:36, height:36, borderRadius:10, background:color+'22', display:'flex', alignItems:'center', justifyContent:'center', color }}>
                    <Ic size={16}/>
                  </div>
                  <div>
                    <div style={{ fontWeight:600, fontSize:14 }}>{label}</div>
                    <div style={{ fontSize:12, color:colors.textMuted }}>{sub}</div>
                  </div>
                </div>
                <Btn size="sm" onClick={() => runIngest(key)} loading={loading === key} disabled={!!loading}>
                  {loading === key ? 'Ingesting…' : 'Ingest'}
                </Btn>
              </div>
            ))}
          </div>

          <div style={{ marginTop:16, paddingTop:16, borderTop:`1px solid ${colors.border}` }}>
            <Btn variant="danger" size="sm" onClick={clearStore} disabled={!!loading}>
              <Icons.Trash size={12}/> Clear Vector Store
            </Btn>
          </div>
        </Card>

        {/* Custom document ingestion */}
        <Card>
          <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16, marginBottom:16 }}>Ingest Custom Document</h3>
          <p style={{ fontSize:13, color:colors.textMuted, marginBottom:16, lineHeight:1.6 }}>
            Paste any text — style guides, competitor analysis, product specs, tone of voice docs.
            It gets chunked and embedded into the RAG store.
          </p>

          <div style={{ marginBottom:12 }}>
            <label style={{ fontSize:12, color:colors.textMuted, display:'block', marginBottom:6 }}>Source Type</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
              {[
                { v:'style_guide', l:'Style Guide' },
                { v:'competitor',  l:'Competitor'  },
                { v:'market_intel',l:'Market Intel' },
                { v:'brand',       l:'Brand Doc'   },
              ].map(({ v, l }) => (
                <div key={v} onClick={() => setCustomSource(v)} style={{
                  padding:'5px 12px', borderRadius:20, cursor:'pointer', fontSize:12, fontWeight:600,
                  background: customSource === v ? colors.accent : 'transparent',
                  color:      customSource === v ? '#fff' : colors.textMuted,
                  border:     `1px solid ${customSource === v ? colors.accent : colors.border}`,
                }}>{l}</div>
              ))}
            </div>
          </div>

          <Input
            value={customText}
            onChange={e => setCustomText(e.target.value)}
            placeholder="Paste your document text here…"
            rows={6}
            style={{ marginBottom:12 }}
          />

          <Btn
            onClick={() => runIngest('custom')}
            loading={loading === 'custom'}
            disabled={!customText.trim() || !!loading}
            style={{ width:'100%', justifyContent:'center' }}
          >
            <Icons.Plus size={14}/> Ingest Document
          </Btn>
        </Card>
      </div>

      {/* Retrieval tester */}
      <Card>
        <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16, marginBottom:4 }}>Test Retrieval</h3>
        <p style={{ fontSize:13, color:colors.textMuted, marginBottom:16 }}>
          Enter a query to see what context the AI retrieves before generating content.
        </p>

        <div style={{ display:'flex', gap:12, marginBottom:results.length ? 20 : 0 }}>
          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="e.g. Instagram caption for product launch, best CTA for SaaS…"
            style={{ flex:1 }}
            onKeyDown={e => e.key === 'Enter' && search()}
          />
          <Btn onClick={search} loading={searching} disabled={!query.trim()}>
            <Icons.Eye size={14}/> Retrieve
          </Btn>
        </div>

        {results.length > 0 && (
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            <div style={{ fontSize:12, color:colors.textMuted }}>
              Found {results.length} relevant chunks (sorted by similarity score):
            </div>
            {results.map((r, i) => (
              <div key={i} style={{ background:colors.bg, border:`1px solid ${colors.border}`, borderRadius:10, padding:'12px 16px' }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                  <Badge color={sourceColors[r.metadata?.source] || colors.textMuted}>
                    {r.metadata?.source || 'unknown'}
                  </Badge>
                  <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                    <span style={{ fontSize:11, color:colors.textMuted }}>similarity</span>
                    <span style={{ fontSize:12, fontWeight:700, color: r.score > 0.7 ? colors.green : colors.accent }}>
                      {(r.score * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
                <p style={{ fontSize:13, color:colors.textDim, lineHeight:1.6 }}>{r.text}</p>
              </div>
            ))}
          </div>
        )}

        {results.length === 0 && query && !searching && (
          <div style={{ textAlign:'center', padding:'24px 0', color:colors.textMuted, fontSize:13 }}>
            No chunks retrieved. Try ingesting data first or lowering the similarity threshold.
          </div>
        )}
      </Card>

      {/* Source breakdown */}
      {stats.total > 0 && (
        <Card style={{ marginTop:20 }}>
          <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14, marginBottom:16 }}>Vector Store Breakdown</h3>
          {Object.entries(stats.bySource).map(([src, count]) => (
            <div key={src} style={{ marginBottom:10 }}>
              <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, marginBottom:4 }}>
                <span style={{ color: sourceColors[src] || colors.textDim, textTransform:'capitalize', fontWeight:600 }}>
                  {src.replace('_',' ')}
                </span>
                <span style={{ color:colors.textMuted }}>{count} chunks</span>
              </div>
              <ProgressBar value={(count / stats.total) * 100} color={sourceColors[src] || colors.accent} />
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
