import { useState } from 'react'
import DB from '@/lib/db'
import { colors } from '@/lib/design'
import { Card, Btn, Badge, ProgressBar, Stat, EmptyState, PageHeader } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

const TYPES     = ['all','ad_copy','caption','headline','cta','email']
const TYPE_COLOR = { ad_copy:colors.accent, caption:colors.accentHot, headline:colors.blue, cta:colors.green, email:colors.accentGold }

export default function Library() {
  const [creatives, setCreatives] = useState(() => DB.getList('creatives') || [])
  const [typeFilter, setTypeFilter] = useState('all')
  const [copied, setCopied] = useState(null)
  const campaigns = DB.getList('campaigns') || []

  const getCampaign = id => campaigns.find(c => c.id === id)

  const copy = async (text, id) => {
    await navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const del = id => {
    DB.delete('creatives', id)
    setCreatives(DB.getList('creatives') || [])
  }

  const filtered = typeFilter === 'all'
    ? creatives
    : creatives.filter(c => c.type === typeFilter)

  const avgScore = creatives.length > 0
    ? Math.round(creatives.reduce((s,c) => s + (c.performance_score||0), 0) / creatives.length)
    : 0

  return (
    <div className="fadeIn">
      <PageHeader title="Creative Library" subtitle="All your AI-generated content in one place"/>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16, marginBottom:24 }}>
        <Stat label="Total Creatives"       value={creatives.length}                                    icon={Icons.FileText}  color={colors.blue}      />
        <Stat label="High Performers (80+)" value={creatives.filter(c => c.performance_score >= 80).length} icon={Icons.Award} color={colors.green}   />
        <Stat label="Avg Score"             value={creatives.length > 0 ? avgScore + '/100' : '—'}     icon={Icons.TrendingUp} color={colors.accentHot}/>
      </div>

      {/* Filter */}
      <Card style={{ padding:12, marginBottom:20 }}>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {TYPES.map(t => (
            <div key={t} onClick={() => setTypeFilter(t)} style={{
              padding:'6px 14px', borderRadius:20, cursor:'pointer',
              fontSize:12, fontWeight:600, transition:'all 0.15s',
              background: typeFilter === t ? (TYPE_COLOR[t] || colors.accent) : 'transparent',
              color:      typeFilter === t ? '#fff' : colors.textMuted,
              border:     `1px solid ${typeFilter === t ? (TYPE_COLOR[t]||colors.accent) : colors.border}`,
              textTransform: 'capitalize',
            }}>{t === 'all' ? `All (${creatives.length})` : t.replace('_',' ')}</div>
          ))}
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState icon={Icons.FileText} title="No creatives yet" body="Build a campaign to generate AI-powered content"/>
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(360px,1fr))', gap:16 }}>
          {filtered.map(c => {
            const campaign = getCampaign(c.campaign_id)
            const tc = TYPE_COLOR[c.type] || colors.accent
            return (
              <Card key={c.id} style={{ padding:18 }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
                  <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                    <Badge color={tc}>{c.type?.replace('_',' ') || 'content'}</Badge>
                    {c.variant && <Badge color={colors.textMuted}>{c.variant}</Badge>}
                  </div>
                  <div style={{ display:'flex', gap:6 }}>
                    <Btn variant="ghost" size="sm" onClick={() => copy(c.content, c.id)}>
                      {copied === c.id
                        ? <Icons.Check size={12} style={{ color:colors.green }}/>
                        : <Icons.Copy size={12}/>}
                    </Btn>
                    <Btn variant="danger" size="sm" onClick={() => del(c.id)}>
                      <Icons.Trash size={12}/>
                    </Btn>
                  </div>
                </div>

                {campaign && (
                  <div style={{ fontSize:11, color:colors.textMuted, marginBottom:8 }}>
                    {campaign.name}
                  </div>
                )}

                <div style={{ background:colors.bg, borderRadius:10, padding:'12px 14px', marginBottom:12, border:`1px solid ${colors.border}` }}>
                  <p style={{ fontSize:13, lineHeight:1.75, whiteSpace:'pre-wrap' }}>{c.content}</p>
                </div>

                {c.angle && (
                  <div style={{ fontSize:12, color:colors.textMuted, marginBottom:10 }}>
                    Angle: <span style={{ color: tc }}>{c.angle}</span>
                  </div>
                )}

                {c.performance_score != null && (
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    <span style={{ fontSize:11, color:colors.textMuted, whiteSpace:'nowrap' }}>Score</span>
                    <ProgressBar value={c.performance_score} color={c.performance_score >= 80 ? colors.green : tc}/>
                    <span style={{ fontSize:11, fontWeight:700, color: c.performance_score >= 80 ? colors.green : tc, minWidth:36 }}>
                      {c.performance_score}/100
                    </span>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
