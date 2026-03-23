/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║              ROOKUS ADVANCED RAG ENGINE — In-Browser Vector Store       ║
 * ║                                                                          ║
 * ║  Pipeline:                                                               ║
 * ║  1. INGEST    — text → smart chunking (sentence-aware, overlap)         ║
 * ║  2. EMBED     — each chunk → 384-dim vector via all-MiniLM-L6-v2        ║
 * ║  3. STORE     — vectors in localStorage (max 1000 chunks, LRU eviction) ║
 * ║  4. RETRIEVE  — HYBRID: dense cosine + BM25 sparse → RRF fusion        ║
 * ║  5. RE-RANK   — MMR (Maximal Marginal Relevance) for diversity          ║
 * ║  6. AUGMENT   — grouped, labelled context block injected into prompt    ║
 * ║                                                                          ║
 * ║  Advanced features:                                                      ║
 * ║  • Hybrid BM25 + vector search with Reciprocal Rank Fusion              ║
 * ║  • MMR re-ranking to prevent redundant chunks in context window         ║
 * ║  • Source-type boosting (brand > campaign > creative > market_intel)    ║
 * ║  • Batch embedding with rate-limit protection                           ║
 * ║  • Graceful text-search fallback when embeddings unavailable            ║
 * ║  • Chunk deduplication by content hash                                  ║
 * ║  • Storage quota guard (auto-prune old entries)                         ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */

import DB from '@/lib/db'

const EMBED_MODEL = 'sentence-transformers/all-MiniLM-L6-v2'
const PROXY_BASE  = '/hf'
const STORE_KEY   = 'rag_vectors_v2'   // v2 key so old data is ignored cleanly
const MAX_CHUNKS  = 1000
const TOP_K       = 6
const MMR_LAMBDA  = 0.65   // 0 = max diversity, 1 = max relevance

// ── Source type constants ─────────────────────────────────────────────────────
export const SOURCE = {
  BRAND:        'brand',
  CAMPAIGN:     'campaign',
  CREATIVE:     'creative',
  MARKET_INTEL: 'market_intel',
  STYLE_GUIDE:  'style_guide',
  COMPETITOR:   'competitor',
}

// Boosting weight per source (higher = surfaced more in re-ranking)
const SOURCE_BOOST = {
  [SOURCE.BRAND]:        1.25,
  [SOURCE.CAMPAIGN]:     1.15,
  [SOURCE.CREATIVE]:     1.20,
  [SOURCE.MARKET_INTEL]: 1.10,
  [SOURCE.STYLE_GUIDE]:  1.05,
  [SOURCE.COMPETITOR]:   1.00,
}

const sleep = ms => new Promise(r => setTimeout(r, ms))

// ── Simple content hash for deduplication ────────────────────────────────────
function hashText(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = (h * 0x01000193) >>> 0
  }
  return h.toString(16)
}

// ── Embedding via HF feature-extraction endpoint ──────────────────────────────
async function embed(text) {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, 512)
  try {
    const res = await fetch(`${PROXY_BASE}/models/${EMBED_MODEL}`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ inputs: clean }),
      signal:  AbortSignal.timeout(10000),
    })
    if (!res.ok) return null
    const data = await res.json()
    // HF returns [[vec...]] for single input
    return Array.isArray(data[0]) ? data[0] : (Array.isArray(data) ? data : null)
  } catch {
    return null
  }
}

/**
 * Batch embed multiple texts, respecting HF free-tier rate limits.
 * Returns an array of vectors (null if embed failed for that text).
 */
async function embedBatch(texts, onProgress) {
  const results = []
  for (let i = 0; i < texts.length; i++) {
    onProgress?.({ done: i, total: texts.length })
    results.push(await embed(texts[i]))
    // Rate-limit protection: 80ms between requests
    if (i < texts.length - 1) await sleep(80)
  }
  return results
}

// ── Cosine similarity ─────────────────────────────────────────────────────────
function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0
  let dot = 0, ma = 0, mb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; ma += a[i] * a[i]; mb += b[i] * b[i]
  }
  return ma && mb ? dot / (Math.sqrt(ma) * Math.sqrt(mb)) : 0
}

// ── Vector store (localStorage) ───────────────────────────────────────────────
const VectorStore = {
  getAll() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]') } catch { return [] }
  },
  save(vectors) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(vectors)) } catch {
      // If quota exceeded, prune oldest 20% and retry
      const pruned = vectors.slice(Math.floor(vectors.length * 0.2))
      try { localStorage.setItem(STORE_KEY, JSON.stringify(pruned)) } catch {}
    }
  },
  clear() { localStorage.removeItem(STORE_KEY) },

  add(entry) {
    const all      = this.getAll()
    const hash     = hashText(entry.text)
    // Deduplicate by content hash
    const filtered = all.filter(e => hashText(e.text) !== hash)
    filtered.push({ ...entry, hash })
    // LRU eviction: keep only MAX_CHUNKS most recent
    if (filtered.length > MAX_CHUNKS) filtered.splice(0, filtered.length - MAX_CHUNKS)
    this.save(filtered)
  },

  addMany(entries) {
    const all     = this.getAll()
    const hashSet = new Set(all.map(e => e.hash ?? hashText(e.text)))
    const novel   = entries.filter(e => {
      const h = hashText(e.text)
      if (hashSet.has(h)) return false
      hashSet.add(h)
      return true
    }).map(e => ({ ...e, hash: hashText(e.text) }))

    const merged = [...all, ...novel]
    if (merged.length > MAX_CHUNKS) merged.splice(0, merged.length - MAX_CHUNKS)
    this.save(merged)
    return novel.length   // returns how many were actually added
  },

  count() { return this.getAll().length },
}

// ── Smart sentence-aware chunker ──────────────────────────────────────────────
/**
 * Splits text into overlapping chunks, preferring sentence boundaries.
 * @param {string} text
 * @param {number} maxWords   Max words per chunk (default 180)
 * @param {number} overlapW   Overlap in words between chunks (default 40)
 */
function chunkText(text, maxWords = 180, overlapW = 40) {
  // Split on sentence endings
  const sentences = text.match(/[^.!?\n]+[.!?\n]*/g) ?? [text]
  const chunks    = []
  let current     = []
  let wordCount   = 0

  for (const sent of sentences) {
    const words = sent.split(/\s+/).filter(Boolean)
    if (wordCount + words.length > maxWords && current.length > 0) {
      chunks.push(current.join(' '))
      // Overlap: carry last `overlapW` words into next chunk
      const overlapWords = current.join(' ').split(/\s+/).slice(-overlapW)
      current   = [...overlapWords, ...words]
      wordCount = current.length
    } else {
      current.push(...words)
      wordCount += words.length
    }
  }
  if (current.length > 5) chunks.push(current.join(' '))
  return chunks.filter(c => c.trim().length > 20)
}

// ── BM25 sparse scoring ───────────────────────────────────────────────────────
/**
 * Lightweight BM25 scoring — no pre-indexing needed, computed on the fly.
 * k1=1.5, b=0.75 (standard defaults)
 */
function bm25Score(query, docText, avgDocLen = 100) {
  const k1    = 1.5
  const b     = 0.75
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2)
  const doc   = docText.toLowerCase()
  const docWords = doc.split(/\s+/)
  const docLen   = docWords.length

  return terms.reduce((score, term) => {
    const tf  = docWords.filter(w => w === term || w.startsWith(term)).length
    const idf = Math.log(1 + 1 / (0.5 + tf))   // simplified IDF
    const bm25 = idf * (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLen / avgDocLen)))
    return score + bm25
  }, 0)
}

// ── Reciprocal Rank Fusion ────────────────────────────────────────────────────
/**
 * Fuses dense (vector) and sparse (BM25) ranked lists using RRF.
 * RRF score = Σ 1/(k + rank_i)  where k=60 (standard constant)
 */
function rrfFusion(denseRanked, sparseRanked, k = 60) {
  const scores = new Map()

  denseRanked.forEach((item, rank) => {
    const id = item.id
    scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank + 1))
  })
  sparseRanked.forEach((item, rank) => {
    const id = item.id
    scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank + 1))
  })

  // Merge items with fused scores
  const allItems = new Map()
  ;[...denseRanked, ...sparseRanked].forEach(item => allItems.set(item.id, item))

  return [...allItems.values()]
    .map(item => ({ ...item, rrfScore: scores.get(item.id) ?? 0 }))
    .sort((a, b) => b.rrfScore - a.rrfScore)
}

// ── MMR Re-ranking ────────────────────────────────────────────────────────────
/**
 * Maximal Marginal Relevance — balances relevance vs. diversity.
 * Prevents redundant chunks occupying the context window.
 * λ=0 → pure diversity, λ=1 → pure relevance
 */
function mmrRerank(candidates, queryVec, k = TOP_K, lambda = MMR_LAMBDA) {
  if (!queryVec || candidates.length <= k) return candidates.slice(0, k)

  const selected  = []
  const remaining = [...candidates]

  while (selected.length < k && remaining.length > 0) {
    let bestIdx  = 0
    let bestScore = -Infinity

    for (let i = 0; i < remaining.length; i++) {
      const cand        = remaining[i]
      const relevance   = cosine(queryVec, cand.vector ?? []) * (SOURCE_BOOST[cand.metadata?.source] ?? 1.0)
      const maxSimilarity = selected.length === 0
        ? 0
        : Math.max(...selected.map(s => cosine(cand.vector ?? [], s.vector ?? [])))
      const mmr = lambda * relevance - (1 - lambda) * maxSimilarity

      if (mmr > bestScore) { bestScore = mmr; bestIdx = i }
    }

    selected.push(remaining[bestIdx])
    remaining.splice(bestIdx, 1)
  }

  return selected
}

// ── Ingest a document into the vector store ───────────────────────────────────
export async function ingestDocument(text, metadata = {}, onProgress) {
  const chunks  = chunkText(text)
  const entries = []

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]
    onProgress?.({ done: i, total: chunks.length, chunk: chunk.slice(0, 60) })

    const vector = await embed(chunk)
    entries.push({
      id:       `${metadata.source ?? 'doc'}_${hashText(chunk)}_${i}`,
      text:     chunk,
      vector,
      metadata: { ...metadata, chunkIndex: i },
      ts:       Date.now(),
    })

    if (i < chunks.length - 1) await sleep(90)
  }

  const added = VectorStore.addMany(entries)
  return { chunks: entries, added }
}

// ── Ingest all brand data from DB ─────────────────────────────────────────────
export async function ingestBrands(onProgress) {
  const brands = DB.getList('brands') ?? []
  for (const brand of brands) {
    const text = [
      `Brand: ${brand.name}`,
      brand.industry          ? `Industry: ${brand.industry}` : '',
      brand.target_audience   ? `Target Audience: ${brand.target_audience}` : '',
      brand.brand_voice       ? `Brand Voice: ${brand.brand_voice}` : '',
      brand.core_values?.length ? `Core Values: ${brand.core_values.join(', ')}` : '',
      brand.tagline           ? `Tagline: ${brand.tagline}` : '',
      brand.unique_selling_points?.length ? `USPs: ${brand.unique_selling_points.join(', ')}` : '',
      brand.competitor_brands?.length     ? `Competitors: ${brand.competitor_brands.join(', ')}` : '',
      brand.color_palette?.length         ? `Color Palette: ${brand.color_palette.join(', ')}` : '',
    ].filter(Boolean).join('\n')

    await ingestDocument(text, { source:SOURCE.BRAND, brandId:brand.id, brandName:brand.name }, onProgress)
  }
}

// ── Ingest campaigns and high-performing creatives ────────────────────────────
export async function ingestCampaigns(onProgress) {
  const campaigns = DB.getList('campaigns') ?? []
  const creatives = DB.getList('creatives')  ?? []

  for (const c of campaigns) {
    const text = [
      `Campaign: ${c.name}`,
      c.product_service          ? `Product/Service: ${c.product_service}` : '',
      c.objective                ? `Objective: ${c.objective}` : '',
      c.target_segment           ? `Target Segment: ${c.target_segment}` : '',
      c.platforms?.length        ? `Platforms: ${c.platforms.join(', ')}` : '',
      c.strategy?.key_message    ? `Key Message: ${c.strategy.key_message}` : '',
      c.strategy?.tone           ? `Tone: ${c.strategy.tone}` : '',
      c.strategy?.content_pillars?.length ? `Content Pillars: ${c.strategy.content_pillars.join(', ')}` : '',
      c.status                   ? `Status: ${c.status}` : '',
    ].filter(Boolean).join('\n')

    await ingestDocument(text, { source:SOURCE.CAMPAIGN, campaignId:c.id, objective:c.objective }, onProgress)
  }

  // Ingest high-performing creatives as reference examples (score ≥ 75)
  const highPerf = creatives.filter(c => (c.performance_score ?? 0) >= 75)
  for (const c of highPerf) {
    if (!c.content) continue
    await ingestDocument(
      `High-performing ${c.type} (score ${c.performance_score}/100):\n${c.content}\nAngle: ${c.angle ?? 'N/A'}\nTone: ${c.tone ?? 'N/A'}\nPlatform fit: ${c.platform_fit?.join(', ') ?? 'universal'}`,
      { source:SOURCE.CREATIVE, type:c.type, score:c.performance_score, campaignId:c.campaign_id },
      onProgress,
    )
  }
}

// ── Built-in marketing knowledge base ────────────────────────────────────────
const MARKETING_KB = [
  { text:'Headlines with numbers (e.g. "7 ways", "3X faster") get 36% higher CTR. Odd numbers outperform even by 20%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'headlines' } },
  { text:'Social proof with specific numbers ("10,000 customers", "98% satisfaction") increases conversions 15-34%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'social_proof' } },
  { text:'Instagram captions under 125 characters get 23% more engagement. Emojis in the first line increase open rates 15%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'instagram' } },
  { text:'Email subject lines with personalization ("Hey [Name]") increase open rates 26%. Question-based subjects beat statements by 10%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'email' } },
  { text:'CTAs using first-person ("Start my free trial") convert 90% better than second-person. Action verbs increase clicks 25%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'cta' } },
  { text:'LinkedIn posts with ≤3 hashtags get 3x more reach. Long-form 1300-2000 char posts outperform short posts for B2B by 40%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'linkedin' } },
  { text:'Scarcity messaging ("Only 3 left", "Ends tonight") increases conversions by 332%. Specific timeframes maximise FOMO effect.', meta:{ source:SOURCE.MARKET_INTEL, topic:'scarcity' } },
  { text:'Video ad scripts need a hook in the first 3 seconds. Starting with a question retains 65% more viewers past the 5-second mark.', meta:{ source:SOURCE.MARKET_INTEL, topic:'video' } },
  { text:'Color psychology: Blue builds trust (finance, healthcare). Orange creates urgency. Green signals sustainability. Red drives impulse.', meta:{ source:SOURCE.MARKET_INTEL, topic:'design' } },
  { text:'PAS framework (Problem-Agitate-Solution) consistently shows 20-40% higher conversions in A/B tests vs other ad structures.', meta:{ source:SOURCE.MARKET_INTEL, topic:'copywriting' } },
  { text:'Emotional advertising outperforms rational advertising 2:1. Campaigns triggering happiness, nostalgia, or surprise get 3x more shares.', meta:{ source:SOURCE.MARKET_INTEL, topic:'psychology' } },
  { text:'TikTok ads that look native (not polished) perform 43% better. Trending sounds increase reach 300%. Vertical video is mandatory.', meta:{ source:SOURCE.MARKET_INTEL, topic:'tiktok' } },
  { text:'Facebook carousel ads have 10x higher CTR than static ads. 3-5 cards is the sweet spot. First card image determines whether users swipe.', meta:{ source:SOURCE.MARKET_INTEL, topic:'facebook' } },
  { text:'Twitter/X thread posts that start with a bold claim or statistic get 3x more engagement. Threads with 5-10 tweets outperform single tweets.', meta:{ source:SOURCE.MARKET_INTEL, topic:'twitter' } },
  { text:'Landing page load time under 2s reduces bounce rate by 47%. Every 1-second delay reduces conversions by 7%.', meta:{ source:SOURCE.MARKET_INTEL, topic:'conversion' } },
  { text:'Testimonials near the CTA button increase conversions by 34%. Video testimonials are 89% more effective than text testimonials.', meta:{ source:SOURCE.MARKET_INTEL, topic:'social_proof' } },
  { text:'Retargeting campaigns have 70% higher conversion rates than cold audience campaigns. 3-7 touchpoints is the optimal frequency cap.', meta:{ source:SOURCE.MARKET_INTEL, topic:'retargeting' } },
  { text:'User-generated content (UGC) is 9.8x more impactful than influencer content. Brands using UGC see 29% higher conversions.', meta:{ source:SOURCE.MARKET_INTEL, topic:'ugc' } },
]

export async function ingestKnowledgeBase(onProgress) {
  const entries = []
  for (let i = 0; i < MARKETING_KB.length; i++) {
    const { text, meta } = MARKETING_KB[i]
    onProgress?.({ done: i, total: MARKETING_KB.length, chunk: text.slice(0, 60) })
    const vector = await embed(text)
    entries.push({ id:`kb_${i}`, text, vector, metadata:meta, ts:Date.now() })
    if (i < MARKETING_KB.length - 1) await sleep(80)
  }
  VectorStore.addMany(entries)
}

// ── Dense retrieval (vector cosine search) ────────────────────────────────────
async function denseRetrieve(query, { minScore = 0.2, sourceFilter, limit = 50 } = {}) {
  const queryVec = await embed(query)
  if (!queryVec) return { results: [], queryVec: null }

  const all     = VectorStore.getAll().filter(e => e.vector)
  const scored  = all
    .filter(e => !sourceFilter || e.metadata?.source === sourceFilter)
    .map(e => ({ ...e, score: cosine(queryVec, e.vector) }))
    .filter(e => e.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)

  return { results: scored, queryVec }
}

// ── Sparse retrieval (BM25 text search) ──────────────────────────────────────
function sparseRetrieve(query, { sourceFilter, limit = 50 } = {}) {
  const all       = VectorStore.getAll()
  const avgDocLen = all.reduce((s, e) => s + e.text.split(/\s+/).length, 0) / (all.length || 1)

  return all
    .filter(e => !sourceFilter || e.metadata?.source === sourceFilter)
    .map(e => ({ ...e, score: bm25Score(query, e.text, avgDocLen) }))
    .filter(e => e.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

// ── Full hybrid retrieve with MMR re-ranking ──────────────────────────────────
export async function retrieve(query, { k = TOP_K, minScore = 0.15, sourceFilter, diversity = true } = {}) {
  const { results: denseResults, queryVec } = await denseRetrieve(query, { minScore, sourceFilter })
  const sparseResults = sparseRetrieve(query, { sourceFilter })

  let candidates

  if (denseResults.length === 0) {
    // No embeddings available — pure BM25 fallback
    candidates = sparseResults.slice(0, k * 3)
  } else {
    // Hybrid RRF fusion
    candidates = rrfFusion(denseResults, sparseResults).slice(0, k * 3)
  }

  // MMR re-ranking for diversity
  if (diversity && queryVec && candidates.length > k) {
    return mmrRerank(candidates, queryVec, k)
  }

  return candidates.slice(0, k)
}

// ── Build context block for prompt injection ──────────────────────────────────
export function buildContext(chunks, { maxChars = 3000 } = {}) {
  if (!chunks.length) return ''

  const sourceLabels = {
    [SOURCE.BRAND]:        '🏢 Brand Knowledge',
    [SOURCE.CAMPAIGN]:     '📊 Past Campaign Intelligence',
    [SOURCE.CREATIVE]:     '✨ High-Performing Creative Examples',
    [SOURCE.MARKET_INTEL]: '📈 Marketing Intelligence & Best Practices',
    [SOURCE.STYLE_GUIDE]:  '🎨 Style Guidelines',
    [SOURCE.COMPETITOR]:   '🔍 Competitor Insights',
  }

  // Group by source
  const bySource = {}
  for (const c of chunks) {
    const src = c.metadata?.source ?? 'general'
    if (!bySource[src]) bySource[src] = []
    bySource[src].push(c)
  }

  // Build sections, with score annotation for debugging
  const sections = []
  for (const [src, items] of Object.entries(bySource)) {
    const label = sourceLabels[src] ?? src
    const lines = items.map(i => {
      const scoreStr = i.score != null ? ` [score:${i.score.toFixed(2)}]` : ''
      return `- ${i.text}${scoreStr}`
    })
    sections.push(`### ${label}\n${lines.join('\n')}`)
  }

  const raw = `\n\n--- RETRIEVED CONTEXT ---\n${sections.join('\n\n')}\n--- END CONTEXT ---`

  // Truncate if over maxChars to protect context window
  return raw.length > maxChars ? raw.slice(0, maxChars) + '\n[…context truncated]' : raw
}

// ── Full RAG query pipeline (public API) ─────────────────────────────────────
export async function ragQuery(query, options = {}) {
  const chunks  = await retrieve(query, options)
  const context = buildContext(chunks, { maxChars: options.maxChars ?? 3000 })
  return { chunks, context, isEmpty: chunks.length === 0 }
}

// ── Stats ─────────────────────────────────────────────────────────────────────
export function ragStats() {
  const all = VectorStore.getAll()
  const bySource = {}
  all.forEach(e => {
    const src = e.metadata?.source ?? 'unknown'
    bySource[src] = (bySource[src] ?? 0) + 1
  })
  return {
    total:      all.length,
    maxChunks:  MAX_CHUNKS,
    bySource,
    hasVectors: all.filter(e => e.vector).length,
    withoutVectors: all.filter(e => !e.vector).length,
  }
}

export { VectorStore }
