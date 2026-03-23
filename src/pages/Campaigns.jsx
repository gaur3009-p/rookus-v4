import { useState } from 'react'
import DB from '@/lib/db'
import { colors } from '@/lib/design'
import { Card, Btn, Badge, Select, StatusBadge, EmptyState, PageHeader } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'

const FILTERS = ['all', 'planning', 'in_progress', 'active', 'completed', 'paused']
const STATUSES = [
  { value:'planning',    label:'Planning'    },
  { value:'in_progress', label:'In Progress' },
  { value:'active',      label:'Active'      },
  { value:'completed',   label:'Completed'   },
  { value:'paused',      label:'Paused'      },
]

export default function Campaigns({ setPage }) {
  const [campaigns, setCampaigns] = useState(() => DB.getList('campaigns') || [])
  const [filter,    setFilter]    = useState('all')
  const brands = DB.getList('brands') || []

  const getBrand = id => brands.find(b => b.id === id)

  const updateStatus = (id, status) => {
    DB.update('campaigns', id, { status })
    setCampaigns(DB.getList('campaigns') || [])
  }

  const deleteCampaign = id => {
    DB.delete('campaigns', id)
    // Also clean up creatives
    const creatives = (DB.getList('creatives') || []).filter(c => c.campaign_id !== id)
    DB.set('creatives', creatives)
    setCampaigns(DB.getList('campaigns') || [])
  }

  const filtered = filter === 'all' ? campaigns : campaigns.filter(c => c.status === filter)

  return (
    <div className="fadeIn">
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:28 }}>
        <PageHeader title="Campaigns" subtitle="Manage all your marketing campaigns"/>
        <Btn onClick={() => setPage('builder')}><Icons.Plus size={14}/> New Campaign</Btn>
      </div>

      {/* Filter tabs */}
      <Card style={{ padding:16, marginBottom:20 }}>
        <div style={{ display:'flex', gap:8, flexWrap:'wrap' }}>
          {FILTERS.map(f => (
            <div key={f} onClick={() => setFilter(f)} style={{
              padding:'6px 14px', borderRadius:20, cursor:'pointer',
              fontSize:13, fontWeight:600, transition:'all 0.15s',
              background: filter === f ? colors.accent : 'transparent',
              color:      filter === f ? '#fff' : colors.textMuted,
              border:     `1px solid ${filter === f ? colors.accent : colors.border}`,
              textTransform: 'capitalize',
            }}>
              {f === 'all' ? `All (${campaigns.length})` : f.replace('_',' ')}
            </div>
          ))}
        </div>
      </Card>

      {/* Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Icons.Target}
          title={filter === 'all' ? 'No campaigns yet' : `No ${filter.replace('_',' ')} campaigns`}
          body="Create your first AI-powered campaign"
          action={<Btn onClick={() => setPage('builder')}><Icons.Sparkles size={14}/> Create Campaign</Btn>}
        />
      ) : (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(320px,1fr))', gap:16 }}>
          {filtered.map(c => {
            const brand = getBrand(c.brand_id)
            return (
              <Card key={c.id} style={{ padding:0, overflow:'hidden' }}>
                <div style={{ height:4, background:'linear-gradient(90deg,#7C3AED,#EC4899)' }}/>
                <div style={{ padding:'20px 20px 16px' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', marginBottom:12 }}>
                    <div style={{ flex:1, marginRight:12 }}>
                      <h3 style={{ fontWeight:700, fontSize:15, marginBottom:4 }}>{c.name}</h3>
                      {brand && <span style={{ fontSize:12, color:colors.textMuted }}>{brand.name}</span>}
                    </div>
                    <StatusBadge status={c.status}/>
                  </div>

                  <p style={{ fontSize:13, color:colors.textMuted, marginBottom:12, lineHeight:1.5 }}>
                    {c.product_service?.slice(0,80)}{c.product_service?.length > 80 && '…'}
                  </p>

                  <div style={{ display:'flex', flexWrap:'wrap', gap:6, marginBottom:12 }}>
                    {c.platforms?.slice(0,3).map(p => <Badge key={p} color={colors.textMuted}>{p}</Badge>)}
                    {c.platforms?.length > 3 && <Badge color={colors.textMuted}>+{c.platforms.length - 3}</Badge>}
                    <Badge color={colors.accentGold}>{c.objective}</Badge>
                  </div>

                  {c.budget > 0 && (
                    <div style={{ fontSize:12, color:colors.textMuted, marginBottom:12, display:'flex', alignItems:'center', gap:4 }}>
                      <Icons.DollarSign size={12}/>${c.budget.toLocaleString()} · {c.duration_days} days
                    </div>
                  )}

                  {/* Strategy key message preview */}
                  {c.strategy?.key_message && (
                    <div style={{ fontSize:12, color:colors.textDim, fontStyle:'italic', marginBottom:12, padding:'8px 12px', background:colors.bg, borderRadius:8, border:`1px solid ${colors.border}` }}>
                      "{c.strategy.key_message.slice(0,80)}…"
                    </div>
                  )}

                  <div style={{ display:'flex', gap:8, borderTop:`1px solid ${colors.border}`, paddingTop:12 }}>
                    <Select
                      value={c.status}
                      onChange={v => updateStatus(c.id, v)}
                      options={STATUSES}
                      style={{ fontSize:12, padding:'5px 8px' }}
                    />
                    <Btn variant="danger" size="sm" onClick={() => deleteCampaign(c.id)}>
                      <Icons.Trash size={12}/>
                    </Btn>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
