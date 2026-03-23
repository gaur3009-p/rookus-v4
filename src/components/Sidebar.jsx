import { colors, gradients } from '@/lib/design'
import * as Icons from '@/components/ui/Icons'
import ModelStatus from '@/components/ModelStatus'

const NAV = [
  { id:'dashboard', label:'Dashboard',        icon: Icons.Zap          },
  { id:'studio',    label:'AI Studio',         icon: Icons.Sparkles     },
  { id:'builder',   label:'Campaign Builder',  icon: Icons.Rocket       },
  { id:'campaigns', label:'Campaigns',          icon: Icons.Target       },
  { id:'posters',   label:'Poster Studio',      icon: Icons.Image        },
  { id:'library',   label:'Library',            icon: Icons.FileText     },
  { id:'analytics', label:'Analytics',          icon: Icons.BarChart     },
  { id:'rag',       label:'Knowledge Base',     icon: Icons.BookOpen     },
  { id:'brand',     label:'Brand Setup',        icon: Icons.Palette      },
]

export default function Sidebar({ page, setPage }) {
  return (
    <aside style={{
      width:220, minHeight:'100vh',
      background:colors.card,
      borderRight:`1px solid ${colors.border}`,
      padding:'24px 0',
      position:'fixed', top:0, left:0, zIndex:100,
      display:'flex', flexDirection:'column',
    }}>
      <div style={{ padding:'0 20px 24px' }}>
        <div style={{ fontFamily:"'Syne',sans-serif", fontWeight:800, fontSize:20,
          background:gradients.primary, WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
          ROOKUS
        </div>
        <div style={{ fontSize:11, color:colors.textMuted, marginTop:2, letterSpacing:'0.1em' }}>
          MARKETING OS
        </div>
      </div>

      <nav style={{ padding:'0 12px', flex:1, overflowY:'auto' }}>
        {NAV.map(({ id, label, icon:Ic }) => {
          const active = page === id
          return (
            <div key={id} onClick={() => setPage(id)}
              onMouseEnter={e => { if (!active) { e.currentTarget.style.background = colors.border; e.currentTarget.style.color = colors.text }}}
              onMouseLeave={e => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = colors.textMuted }}}
              style={{
                display:'flex', alignItems:'center', gap:10,
                padding:'9px 12px', borderRadius:10, cursor:'pointer', marginBottom:2,
                background:  active ? colors.accent+'22' : 'transparent',
                color:       active ? colors.accent : colors.textMuted,
                borderLeft:  active ? `2px solid ${colors.accent}` : '2px solid transparent',
                transition:  'all 0.15s',
                fontSize:13, fontWeight: active ? 600 : 400,
              }}>
              <Ic size={15}/>
              {label}
            </div>
          )
        })}
      </nav>

      <div style={{ padding:'12px 12px 16px', borderTop:`1px solid ${colors.border}` }}>
        <ModelStatus/>
      </div>
    </aside>
  )
}
