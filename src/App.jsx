import { useState, useEffect, Component } from 'react'
import Sidebar         from '@/components/Sidebar'
import { warmupModels } from '@/lib/ai'
import Dashboard       from '@/pages/Dashboard'
import Studio          from '@/pages/Studio'
import CampaignBuilder from '@/pages/CampaignBuilder'
import Campaigns       from '@/pages/Campaigns'
import Library         from '@/pages/Library'
import Analytics       from '@/pages/Analytics'
import BrandSetup      from '@/pages/BrandSetup'
import RAGManager      from '@/pages/RAGManager'
import PosterStudio    from '@/pages/PosterStudio'
import { colors } from '@/lib/design'

export const PAGES = {
  dashboard: Dashboard,
  studio:    Studio,
  builder:   CampaignBuilder,
  campaigns: Campaigns,
  library:   Library,
  analytics: Analytics,
  brand:     BrandSetup,
  rag:       RAGManager,
  posters:   PosterStudio,
}

// ── Error boundary — shows what crashed instead of a blank screen ─────────────
class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null } }
  static getDerivedStateFromError(err) { return { error: err } }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 40, fontFamily: 'monospace', background: '#0A0A0F', color: '#EF4444', minHeight: '100vh' }}>
          <h2 style={{ fontFamily: 'sans-serif', marginBottom: 16, color: '#E2E8F0' }}>
            ⚠️ Rookus crashed — check the browser console (F12) for details
          </h2>
          <pre style={{ background: '#12121A', padding: 20, borderRadius: 8, overflow: 'auto', fontSize: 13, lineHeight: 1.6, color: '#EF4444' }}>
            {this.state.error.message}
            {'\n\n'}
            {this.state.error.stack}
          </pre>
          <button
            onClick={() => this.setState({ error: null })}
            style={{ marginTop: 20, padding: '10px 20px', background: '#7C3AED', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14 }}
          >
            Try Again
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState('dashboard')
  const Page = PAGES[page] || Dashboard

  // Fire-and-forget: warm up smaller models to reduce cold-start latency
  useEffect(() => { warmupModels() }, [])

  return (
    <ErrorBoundary>
      <div style={{ display: 'flex', minHeight: '100vh', background: colors.bg }}>
        <Sidebar page={page} setPage={setPage} />
        <main style={{ marginLeft: 220, flex: 1, padding: '32px 36px', minHeight: '100vh', overflowY: 'auto' }}>
          <ErrorBoundary>
            <Page setPage={setPage} />
          </ErrorBoundary>
        </main>
      </div>
    </ErrorBoundary>
  )
}
