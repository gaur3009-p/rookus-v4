# 🚀 Rookus Marketing OS

AI-powered marketing platform built on Hugging Face's free Inference API.

---

## Quick Start (GitHub Codespaces)

```bash
# 1. Install dependencies (runs automatically via postCreateCommand)
npm install

# 2. Set your HF key (free at huggingface.co/settings/tokens)
export HF_API_KEY=hf_your_token_here

# 3. Start everything
npm run dev
```

The app opens automatically at port 3000.

> **No key yet?** You can still run the app and explore the UI:
> ```bash
> npm run dev
> ```
> AI features will show "No Key" status. Image generation via Pollinations still works.

---

## Architecture

```
Browser (port 3000)
  └── Vite dev server
        ├── /hf/*  → proxy (port 4000) → HF Inference API  [needs HF_API_KEY]
        └── /img/* → proxy (port 4000) → Pollinations.ai   [free, no key]
```

The proxy (`server/proxy.js`) keeps your API key **server-side only** — it never reaches the browser.

---

## Scripts

| Command             | What it does                                  |
|---------------------|-----------------------------------------------|
| `npm run dev`       | Start proxy + Vite together (recommended)     |
| `npm run dev:vite`  | Start Vite only (no proxy — UI loads, AI off) |
| `npm run proxy`     | Start proxy only                              |
| `npm run build`     | Production build                              |
| `npm run preview`   | Preview production build                      |

---

## Models Used

| Feature    | Model                            | Fallback                      |
|------------|----------------------------------|-------------------------------|
| Studio     | Qwen/Qwen2.5-72B-Instruct        | Qwen/Qwen2.5-7B-Instruct      |
| Strategy   | mistralai/Mixtral-8x7B-Instruct  | mistralai/Mistral-7B-Instruct |
| Creatives  | meta-llama/Llama-3.1-8B-Instruct | Llama-3.1-70B-Instruct        |
| Analytics  | Qwen/Qwen2.5-72B-Instruct        | Qwen/Qwen2.5-7B-Instruct      |
| Embeddings | sentence-transformers/all-MiniLM-L6-v2 | heuristic fallback       |
| Images     | Pollinations Flux (free)         | —                             |

All models are on HF's **free** Serverless Inference tier. Cold starts can take 10–30s.

---

## Troubleshooting

**Vite warning: `Invalid key: jsx`**
→ Fixed in v1.1. Pull latest or delete `vite.config.js` and replace with the version in this repo.

**Proxy exits immediately on startup**
→ Old behavior. New proxy starts even without a key and shows a warning instead.

**Models show "No Key" in the status panel**
→ Run `export HF_API_KEY=hf_xxx` in your terminal, then `npm run dev` again.

**Models show "Loading" for 30+ seconds**
→ Normal on HF free tier. Models cold-start. The app auto-retries.

**Models show "Error" after retrying**
→ HF free tier has rate limits. Wait a minute and try again.
