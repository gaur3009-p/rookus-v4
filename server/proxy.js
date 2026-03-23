/**
 * Rookus Proxy Server
 * ─────────────────────────────────────────────────────────────────────────────
 * Run in Codespaces:
 *   export HF_API_KEY=hf_xxxx
 *   npm run dev
 *
 * Handles HF endpoint formats:
 *   1. /hf/models/{model}/v1/chat/completions  → Serverless Inference (chat)
 *   2. /hf/models/{model}                      → Legacy feature-extraction (embeddings)
 *   3. /hf/v1/images/generations               → HF Image generation
 *
 * Also handles Pollinations (free image gen, no key needed):
 *   4. /img/...  → https://image.pollinations.ai/...
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * KEY CHANGE vs original: If HF_API_KEY is missing, the proxy starts anyway:
 *   • /img/* routes still work (Pollinations is free, no key needed)
 *   • /hf/*  routes return 503 with a clear JSON error so the UI can show it
 *   • Vite dev server is NOT blocked — the app loads fine, shows model status
 * ─────────────────────────────────────────────────────────────────────────────
 */

import express  from 'express'
import cors     from 'cors'
import https    from 'https'
import fs       from 'fs'
import path     from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// ── Load .env.local as fallback ───────────────────────────────────────────────
const envPath = path.resolve(__dirname, '../.env.local')
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const t = line.trim()
    if (!t || t.startsWith('#')) return
    const [k, ...v] = t.split('=')
    if (k && v.length && !process.env[k]) process.env[k] = v.join('=').trim()
  })
  console.log('📄  Loaded .env.local')
}

const HF_KEY = process.env.HF_API_KEY
if (!HF_KEY) {
  console.warn('\n⚠️   HF_API_KEY not set — proxy running in no-key mode.')
  console.warn('    AI features (Studio, Strategy, Creatives, Analytics) will return 503.')
  console.warn('    Image generation via Pollinations still works.')
  console.warn('\n    To enable AI: export HF_API_KEY=hf_your_token  then restart npm run dev\n')
} else {
  console.log(`✅  HF_API_KEY ready  (${HF_KEY.slice(0, 10)}…)`)
}

const app  = express()
const PORT = parseInt(process.env.PROXY_PORT || '4000')

app.use(cors({ origin: '*' }))
app.use(express.json({ limit: '8mb' }))

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({
  ok:     true,
  ts:     Date.now(),
  hasKey: !!HF_KEY,
}))

// ── Generic upstream fetch helper ─────────────────────────────────────────────
function proxyTo(targetHost, targetPath, method, body, extraHeaders, res) {
  const bodyStr = body ? JSON.stringify(body) : undefined
  const options = {
    hostname: targetHost,
    port:     443,
    path:     targetPath,
    method,
    headers: {
      'Content-Type': 'application/json',
      ...extraHeaders,
      ...(bodyStr ? { 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
    },
  }

  const req = https.request(options, upstream => {
    const chunks = []
    upstream.on('data', c => chunks.push(c))
    upstream.on('end', () => {
      const raw = Buffer.concat(chunks)
      res.status(upstream.statusCode)
      const ct = upstream.headers['content-type'] || ''
      if (ct.includes('image/')) {
        res.set('Content-Type', ct).send(raw)
      } else {
        try   { res.json(JSON.parse(raw.toString('utf8'))) }
        catch { res.send(raw) }
      }
    })
  })

  req.on('error', err => {
    console.error('[proxy] upstream error:', err.message)
    res.status(502).json({ error: err.message })
  })

  if (bodyStr) req.write(bodyStr)
  req.end()
}

// ── Route 1: HF Inference API ─────────────────────────────────────────────────
app.all('/hf/*', (req, res) => {
  if (!HF_KEY) {
    return res.status(503).json({
      error:   'HF_API_KEY not configured',
      message: 'Set the HF_API_KEY environment variable and restart the proxy.',
      hint:    'Run: export HF_API_KEY=hf_your_token  then  npm run dev',
    })
  }
  const hfPath = req.path.replace(/^\/hf/, '')
  proxyTo(
    'api-inference.huggingface.co',
    hfPath,
    req.method,
    req.body,
    { Authorization: `Bearer ${HF_KEY}`, 'x-wait-for-model': 'true' },
    res,
  )
})

// ── Route 2: Pollinations image generation (free, no key) ────────────────────
app.get('/img/*', (req, res) => {
  const imgPath  = req.path.replace(/^\/img/, '')
  const queryStr = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : ''

  const options = {
    hostname: 'image.pollinations.ai',
    port:     443,
    path:     imgPath + queryStr,
    method:   'GET',
    headers:  { 'User-Agent': 'Rookus/1.0' },
  }

  const imgReq = https.request(options, upstream => {
    const chunks = []
    upstream.on('data', c => chunks.push(c))
    upstream.on('end', () => {
      const raw = Buffer.concat(chunks)
      const ct  = upstream.headers['content-type'] || 'image/jpeg'
      res.status(upstream.statusCode).set('Content-Type', ct).send(raw)
    })
  })

  imgReq.on('error', err => res.status(502).json({ error: err.message }))
  imgReq.end()
})

app.listen(PORT, () => {
  console.log(`🚀  Proxy running → http://localhost:${PORT}`)
  console.log(`    /hf/*  → HF Inference API  ${HF_KEY ? '(authenticated ✅)' : '(⚠️  no key — AI disabled)'}`)
  console.log(`    /img/* → Pollinations image gen (free, always on)`)
})
