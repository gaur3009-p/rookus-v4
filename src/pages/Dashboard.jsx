import { useState } from 'react'
import DB from '@/lib/db'
import { colors, gradients } from '@/lib/design'
import { Card, Btn, Badge, Stat, StatusBadge } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

export default function Dashboard({ setPage }) {
  const [campaigns] = useState(() => DB.getList('campaigns') || [])
  const [brands]    = useState(() => DB.getList('brands')    || [])
  const [creatives] = useState(() => DB.getList('creatives') || [])

  const active   = campaigns.filter(c => c.status === 'active' || c.status === 'in_progress').length
  const avgScore = creatives.length > 0
    ? Math.round(creatives.reduce((s, c) => s + (c.performance_score || 0), 0) / creatives.length)
    : 0

  return (
    <div className="fadeIn">
      {/* Hero */}
      <div style={{
        background: 'linear-gradient(135deg,#0D0D1A 0%,#1A0A2E 50%,#0D0D1A 100%)',
        borderRadius: 20, padding: '48px', marginBottom: 32,
        position: 'relative', overflow: 'hidden',
        border: `1px solid ${colors.border}`,
      }}>
        <div style={{ position:'absolute', top:-60, right:-60, width:240, height:240, borderRadius:'50%', background: colors.accent+'15' }} />
        <div style={{ position:'absolute', bottom:-40, left:200, width:160, height:160, borderRadius:'50%', background: colors.accentHot+'10' }} />
        <div style={{ position:'relative', zIndex:1 }}>
          <Badge color={colors.accent}>AI MARKETING OS</Badge>
          <h1 style={{ fontSize:42, fontWeight:800, margin:'16px 0 12px', lineHeight:1.1 }}>
            Welcome to{' '}
            <span style={{ background:gradients.primary, WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
              Rookus
            </span>
          </h1>
          <p style={{ color:colors.textDim, fontSize:17, maxWidth:520, marginBottom:28, lineHeight:1.6 }}>
            Your AI-powered creative campaign engine. Build campaigns, generate content, and drive results.
          </p>
          <div style={{ display:'flex', gap:12, flexWrap:'wrap' }}>
            <Btn onClick={() => setPage('studio')} size="lg">
              <Icons.Sparkles size={18}/> Start Creating
            </Btn>
            <Btn onClick={() => setPage('builder')} variant="ghost" size="lg">
              <Icons.Rocket size={18}/> Campaign Builder
            </Btn>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:16, marginBottom:32 }}>
        <Stat label="Total Campaigns"     value={campaigns.length}  icon={Icons.Target}     color={colors.accent}    />
        <Stat label="Active Now"          value={active}             icon={Icons.Rocket}     color={colors.accentHot} />
        <Stat label="Creatives Generated" value={creatives.length}   icon={Icons.FileText}   color={colors.blue}      />
        <Stat label="Avg Quality Score"   value={avgScore + '/100'}  icon={Icons.Award}      color={colors.accentGold}/>
      </div>

      {/* Recent campaigns */}
      <Card style={{ marginBottom:24 }}>
        <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
          <h2 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:18 }}>Recent Campaigns</h2>
          <Btn variant="ghost" size="sm" onClick={() => setPage('campaigns')}>
            View All <Icons.ArrowRight size={14}/>
          </Btn>
        </div>

        {campaigns.length === 0 ? (
          <div style={{ textAlign:'center', padding:'40px 0' }}>
            <Icons.Target size={40} style={{ color:colors.textMuted, margin:'0 auto 12px', display:'block' }}/>
            <p style={{ color:colors.textMuted, marginBottom:16 }}>No campaigns yet. Create your first one!</p>
            <Btn onClick={() => setPage('builder')}><Icons.Plus size={14}/> Create Campaign</Btn>
          </div>
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'repeat(2,1fr)', gap:12 }}>
            {campaigns.slice(0, 4).map(c => (
              <div key={c.id} style={{ background:colors.bg, border:`1px solid ${colors.border}`, borderRadius:12, padding:16 }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
                  <span style={{ fontWeight:600, fontSize:14 }}>{c.name}</span>
                  <StatusBadge status={c.status}/>
                </div>
                <p style={{ fontSize:12, color:colors.textMuted, marginBottom:8 }}>
                  {(c.product_service || '').slice(0, 70)}{(c.product_service || '').length > 70 && '…'}
                </p>
                <div style={{ display:'flex', gap:6, flexWrap:'wrap' }}>
                  {(c.platforms || []).slice(0, 3).map(p => <Badge key={p} color={colors.textMuted}>{p}</Badge>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Quick actions */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:16 }}>
        {[
          { id:'studio',    icon:Icons.Sparkles,   title:'AI Studio',        body:'Chat with AI to build complete campaigns.',                       color:colors.accent     },
          { id:'posters',   icon:Icons.Image,      title:'Poster Studio',    body:'Generate stunning marketing visuals with Flux SDXL.',             color:colors.accentHot  },
          { id:'analytics', icon:Icons.TrendingUp, title:'Analytics',        body:'Track performance and get AI-powered insights.',                  color:colors.accentGold },
        ].map(({ id, icon:Ic, title, body, color }) => (
          <Card key={id} hoverable onClick={() => setPage(id)}>
            <div style={{ width:44, height:44, background:color+'22', borderRadius:12, display:'flex', alignItems:'center', justifyContent:'center', marginBottom:14, color }}>
              <Ic size={20}/>
            </div>
            <h3 style={{ fontFamily:"'Syne',sans-serif", fontWeight:700, fontSize:15, marginBottom:6 }}>{title}</h3>
            <p style={{ fontSize:13, color:colors.textMuted, lineHeight:1.6 }}>{body}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}
