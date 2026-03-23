import { useState } from 'react'
import DB from '@/lib/db'
import { colors } from '@/lib/design'
import { Card, Btn, Badge, Input, Select, Label, PageHeader } from '@/components/ui'
import * as Icons from '@/components/ui/Icons'
import { BRAND_VOICES } from '@/lib/design'

const EMPTY_FORM = {
  name: '', industry: '', target_audience: '', brand_voice: 'professional',
  core_values: [], tagline: '', color_palette: [], unique_selling_points: [],
}

export default function BrandSetup() {
  const [brands, setBrands]     = useState(() => DB.getList('brands') || [])
  const [form, setForm]         = useState(EMPTY_FORM)
  const [editing, setEditing]   = useState(null)
  const [saving, setSaving]     = useState(false)
  const [newItems, setNewItems] = useState({ core_values:'', color_palette:'', unique_selling_points:'' })

  const refresh = () => setBrands(DB.getList('brands') || [])

  const save = async () => {
    if (!form.name || !form.industry) return
    setSaving(true)
    await new Promise(r => setTimeout(r, 250))
    editing ? DB.update('brands', editing, form) : DB.push('brands', form)
    refresh()
    setForm(EMPTY_FORM)
    setEditing(null)
    setSaving(false)
  }

  const editBrand   = b  => { setEditing(b.id); setForm({ ...b }) }
  const deleteBrand = id => { DB.delete('brands', id); refresh() }
  const reset       = () => { setEditing(null); setForm(EMPTY_FORM) }

  const addItem = field => {
    const v = newItems[field]?.trim()
    if (!v) return
    setForm(f => ({ ...f, [field]: [...(f[field] || []), v] }))
    setNewItems(n => ({ ...n, [field]: '' }))
  }
  const removeItem = (field, idx) =>
    setForm(f => ({ ...f, [field]: f[field].filter((_, i) => i !== idx) }))

  const chips = (field, color, placeholder) => (
    <div style={{ marginBottom: 20 }}>
      <Label>{placeholder}</Label>
      <div style={{ display:'flex', gap:8, marginBottom:8 }}>
        <Input
          value={newItems[field] || ''}
          onChange={e => setNewItems(n => ({ ...n, [field]: e.target.value }))}
          placeholder={`Add ${placeholder.toLowerCase()}…`}
          onKeyDown={e => e.key === 'Enter' && addItem(field)}
        />
        <Btn onClick={() => addItem(field)} variant="ghost" size="sm"><Icons.Plus size={14}/></Btn>
      </div>
      <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
        {(form[field] || []).map((v, i) => (
          <span key={i} style={{
            display:'inline-flex', alignItems:'center', gap:6,
            background: color+'22', color, padding:'4px 10px',
            borderRadius:20, fontSize:12, border:`1px solid ${color}33`,
          }}>
            {v}
            <button onClick={() => removeItem(field, i)}
              style={{ background:'none', border:'none', color, cursor:'pointer', display:'flex', padding:0 }}>
              <Icons.X size={10}/>
            </button>
          </span>
        ))}
      </div>
    </div>
  )

  return (
    <div className="fadeIn">
      <PageHeader title="Brand Setup" subtitle="Define your brand identity for smarter AI-powered campaigns" />

      {/* Existing brands */}
      {brands.length > 0 && (
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontWeight:700, fontSize:16, marginBottom:16, fontFamily:"'Syne',sans-serif" }}>Your Brands</h2>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(280px,1fr))', gap:16 }}>
            {brands.map(b => (
              <Card key={b.id} style={{ padding:20 }}>
                <div style={{ display:'flex', justifyContent:'space-between', marginBottom:12 }}>
                  <div>
                    <div style={{ fontWeight:700, fontSize:16 }}>{b.name}</div>
                    <div style={{ fontSize:12, color:colors.textMuted }}>{b.industry}</div>
                  </div>
                  <div style={{ display:'flex', gap:6 }}>
                    <Btn variant="ghost"  size="sm" onClick={() => editBrand(b)}>Edit</Btn>
                    <Btn variant="danger" size="sm" onClick={() => deleteBrand(b.id)}><Icons.Trash size={12}/></Btn>
                  </div>
                </div>
                <Badge color={colors.accentHot}>{b.brand_voice}</Badge>
                {b.tagline && (
                  <p style={{ fontSize:12, color:colors.textDim, marginTop:8, fontStyle:'italic' }}>
                    "{b.tagline}"
                  </p>
                )}
                {b.core_values?.length > 0 && (
                  <div style={{ display:'flex', flexWrap:'wrap', gap:4, marginTop:10 }}>
                    {b.core_values.slice(0,3).map((v,i) => (
                      <Badge key={i} color={colors.blue}>{v}</Badge>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Form */}
      <Card>
        <h2 style={{ fontWeight:700, fontSize:18, marginBottom:24, fontFamily:"'Syne',sans-serif" }}>
          {editing ? 'Edit Brand' : 'Create New Brand'}
        </h2>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 24px' }}>
          <div style={{ marginBottom:20 }}>
            <Label>Brand Name *</Label>
            <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Acme Corp" />
          </div>
          <div style={{ marginBottom:20 }}>
            <Label>Industry *</Label>
            <Input value={form.industry} onChange={e => setForm(f => ({ ...f, industry: e.target.value }))} placeholder="e.g. Technology, Fashion" />
          </div>
        </div>

        <div style={{ marginBottom:20 }}>
          <Label>Target Audience</Label>
          <Input value={form.target_audience} onChange={e => setForm(f => ({ ...f, target_audience: e.target.value }))}
            placeholder="Describe your ideal customer — age, interests, behaviors…" rows={3} />
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'0 24px' }}>
          <div style={{ marginBottom:20 }}>
            <Label>Brand Voice *</Label>
            <Select
              value={form.brand_voice}
              onChange={v => setForm(f => ({ ...f, brand_voice: v }))}
              options={BRAND_VOICES.map(v => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) }))}
            />
          </div>
          <div style={{ marginBottom:20 }}>
            <Label>Tagline</Label>
            <Input value={form.tagline} onChange={e => setForm(f => ({ ...f, tagline: e.target.value }))} placeholder="Your memorable brand slogan" />
          </div>
        </div>

        {chips('core_values',           colors.accent,    'Core Values')}
        {chips('color_palette',          colors.accentHot, 'Color Palette')}
        {chips('unique_selling_points',  colors.green,     'Unique Selling Points')}

        <div style={{ display:'flex', gap:12, justifyContent:'flex-end', borderTop:`1px solid ${colors.border}`, paddingTop:24 }}>
          {editing && <Btn variant="ghost" onClick={reset}>Cancel</Btn>}
          <Btn onClick={save} loading={saving} disabled={!form.name || !form.industry}>
            <Icons.Save size={14}/> {editing ? 'Update Brand' : 'Create Brand'}
          </Btn>
        </div>
      </Card>
    </div>
  )
}
