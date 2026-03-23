import { useState } from 'react'
import DB from '@/lib/db'
import { generateAnalyticsInsights } from '@/lib/ai'
import { analyticsInsightPrompt } from '@/lib/prompts'
import { colors, gradients } from '@/lib/design'
import { Card, Btn, Badge, Stat, ProgressBar, PageHeader } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

function BarList({ title, data, colors: colorList }) {
  const max = Math.max(...Object.values(data), 1)
  return (
    <Card>
      <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:14, marginBottom:16 }}>{title}</h3>
      {Object.keys(data).length === 0
        ? <p style={{ color:colors.textMuted, fontSize:13 }}>No data yet</p>
        : Object.entries(data).map(([k, v], i) => (
          <div key={k} style={{ marginBottom:10 }}>
            <div style={{ display:'flex', justifyContent:'space-between', fontSize:12, marginBottom:4 }}>
              <span style={{ color:colors.textDim, textTransform:'capitalize' }}>{k.replace('_',' ')}</span>
              <span style={{ fontWeight:700, color: colorList[i % colorList.length] }}>{v}</span>
            </div>
            <ProgressBar value={(v / max) * 100} color={colorList[i % colorList.length]}/>
          </div>
        ))
      }
    </Card>
  )
}

export default function Analytics() {
  const campaigns = DB.getList('campaigns') || []
  const creatives = DB.getList('creatives') || []

  const [aiInsight,      setAiInsight]      = useState('')
  const [loadingInsight, setLoadingInsight] = useState(false)

  // Aggregate stats
  const statusDist = {}
  campaigns.forEach(c => { statusDist[c.status] = (statusDist[c.status] || 0) + 1 })

  const objectiveDist = {}
  campaigns.forEach(c => { objectiveDist[c.objective] = (objectiveDist[c.objective] || 0) + 1 })

  const platformDist = {}
  campaigns.forEach(c => c.platforms?.forEach(p => { platformDist[p] = (platformDist[p] || 0) + 1 }))

  const typeDist = {}
  creatives.forEach(c => { typeDist[c.type] = (typeDist[c.type] || 0) + 1 })

  const avgScore    = creatives.length > 0
    ? Math.round(creatives.reduce((s,c) => s + (c.performance_score||0), 0) / creatives.length)
    : 0
  const highPerf    = creatives.filter(c => c.performance_score >= 80).length
  const topPlatform = Object.entries(platformDist).sort((a,b) => b[1]-a[1])[0]?.[0]

  const CHART_COLORS = [colors.accent, colors.accentHot, colors.blue, colors.green, colors.accentGold]

  const getInsight = async () => {
    setLoadingInsight(true)
    try {
      const stats = { campaigns: campaigns.length, statusDist, objectiveDist, platformDist, creatives: creatives.length, avgScore, highPerformers: highPerf }
      const text = await generateAnalyticsInsights(analyticsInsightPrompt(stats))
      setAiInsight(text)
    } catch(e) { console.error('Analytics insight error:', e) }
    setLoadingInsight(false)
  }

  const STATIC_INSIGHTS = [
    { title:'Performance Trend',  body: `Average creative score is ${avgScore}/100. ${avgScore >= 70 ? 'Content is resonating well with audiences.' : 'Consider A/B testing different messaging angles to improve scores.'}` },
    { title:'Campaign Balance',   body: `${campaigns.filter(c=>c.status==='active').length} active campaigns running. ${campaigns.filter(c=>c.status==='planning').length > 3 ? 'Several in planning — launch your strongest concepts first.' : 'Maintain momentum with new campaigns.'}` },
    { title:'Top Performers',     body: `${highPerf} creatives scored 80+. ${highPerf > 0 ? 'Study these to understand what resonates with your audience.' : 'Keep testing to discover your winning formula.'}` },
    { title:'Platform Strategy',  body: topPlatform ? `Most active platform: ${topPlatform}. Diversifying across channels can increase reach and reduce dependence on a single platform.` : 'Define your platform strategy to maximize campaign reach and impact.' },
  ]

  return (
    <div className="fadeIn">
      <PageHeader title="Analytics" subtitle="Track performance and get AI-powered insights"/>

      {/* Key metrics */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:24 }}>
        <Stat label="Total Campaigns"  value={campaigns.length}                                                     icon={Icons.Target}    color={colors.accent}    />
        <Stat label="Active Campaigns" value={campaigns.filter(c=>c.status==='active'||c.status==='in_progress').length} icon={Icons.Rocket} color={colors.accentHot}/>
        <Stat label="Avg Creative Score" value={avgScore + '/100'}                                                  icon={Icons.Award}     color={colors.green}     />
        <Stat label="High Performers"  value={highPerf}                                                             icon={Icons.TrendingUp} color={colors.blue}     />
      </div>

      {/* Charts */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:20, marginBottom:24 }}>
        <BarList title="Campaign Status"   data={statusDist}    colors={CHART_COLORS}/>
        <BarList title="Objectives"        data={objectiveDist} colors={CHART_COLORS}/>
        <BarList title="Top Platforms"     data={Object.fromEntries(Object.entries(platformDist).sort((a,b)=>b[1]-a[1]).slice(0,5))} colors={CHART_COLORS}/>
      </div>

      {/* Creative type breakdown */}
      {Object.keys(typeDist).length > 0 && (
        <div style={{ marginBottom:24 }}>
          <BarList title="Creative Types" data={typeDist} colors={CHART_COLORS}/>
        </div>
      )}

      {/* AI Insights */}
      <Card style={{ background:'linear-gradient(135deg,#0D0D1A,#1A0A2E)', borderColor:colors.accent+'44' }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <div style={{ display:'flex', alignItems:'center', gap:12 }}>
            <div style={{ width:36, height:36, borderRadius:10, background:gradients.primary, display:'flex', alignItems:'center', justifyContent:'center' }}>
              <Icons.Zap size={16} style={{ color:'#fff' }}/>
            </div>
            <div>
              <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:16 }}>AI-Powered Insights</h3>
              <p style={{ fontSize:12, color:colors.textMuted }}>Generated by Claude based on your data</p>
            </div>
          </div>
          <Btn onClick={getInsight} loading={loadingInsight} size="sm">
            {!loadingInsight && <Icons.Sparkles size={13}/>} Generate Insights
          </Btn>
        </div>

        {aiInsight ? (
          <div style={{ background:colors.bg+'88', borderRadius:10, padding:20, border:`1px solid ${colors.border}`, fontSize:14, lineHeight:1.8, color:colors.textDim }}>
            {aiInsight.split('\n').map((line, i) => {
              if (!line.trim()) return <div key={i} style={{ height:8 }}/>
              if (/^\d+\.|^#{1,3} /.test(line)) return <p key={i} style={{ fontWeight:700, color:colors.text, marginBottom:4, marginTop:i>0?12:0 }}>{line.replace(/^#{1,3} |\d+\. /,'')}</p>
              if (line.startsWith('**') && line.endsWith('**')) return <p key={i} style={{ fontWeight:700, color:colors.accent }}>{line.slice(2,-2)}</p>
              return <p key={i}>{line}</p>
            })}
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
            {STATIC_INSIGHTS.map(({ title, body }) => (
              <div key={title} style={{ background:colors.bg+'66', borderRadius:10, padding:16, border:`1px solid ${colors.border}` }}>
                <h4 style={{ fontWeight:700, fontSize:13, marginBottom:8, color:colors.text }}>{title}</h4>
                <p style={{ fontSize:13, color:colors.textMuted, lineHeight:1.6 }}>{body}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
