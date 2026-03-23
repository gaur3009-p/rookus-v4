/**
 * All AI prompt templates for Rookus.
 * Tuned per-model — Mixtral needs tighter JSON instructions than Llama.
 */

// ─── Studio system prompt (Qwen2.5-72B) ──────────────────────────────────────
export const STUDIO_SYSTEM = `You are Rookus AI, an expert marketing strategist and creative director built for enterprise marketing teams.

Your capabilities:
- Full campaign strategy development (positioning, messaging architecture, channel mix)
- Creative copywriting: ad copy, social captions, email subject lines, taglines, scripts, CTAs
- Brand voice analysis and tone-of-voice guidelines
- Competitive positioning and differentiation strategy
- A/B testing frameworks and hypothesis generation
- Content calendar planning and posting cadences

Formatting rules:
- Use markdown with clear section headers (##)
- When generating copy, always produce 3+ variations with different angles
- Label each variation clearly (Variant A / B / C or by angle name)
- End every response with a "Next Steps" section
- Be specific, data-informed, and actionable — never generic

Tailor every response to the brand's voice, target audience, and objectives when context is provided.`

// ─── Strategy prompt (Mixtral-8x22B) ─────────────────────────────────────────
// Mixtral follows explicit JSON schemas very reliably.
export function strategyPrompt(data, brand, customInstructions = '') {
  return `Generate a comprehensive marketing strategy. Respond with ONLY a JSON object — no other text.

INPUT:
Brand: ${brand?.name ?? 'Unknown'} | Voice: ${brand?.brand_voice ?? 'professional'}
Brand Values: ${brand?.core_values?.join(', ') ?? 'N/A'}
Brand Audience: ${brand?.target_audience ?? 'N/A'}
USPs: ${brand?.unique_selling_points?.join(', ') ?? 'N/A'}
Competitors: ${brand?.competitor_brands?.join(', ') ?? 'N/A'}

Campaign Name: ${data.name}
Product/Service: ${data.product_service}
Objective: ${data.objective}
Target Segment: ${data.target_segment}
Platforms: ${data.platforms?.join(', ')}
Budget: $${data.budget}
Duration: ${data.duration_days} days
${customInstructions ? `Special Instructions: ${customInstructions}` : ''}

OUTPUT FORMAT — return exactly this JSON structure:
{
  "key_message": "The single most important thing to communicate (1-2 sentences)",
  "positioning": "How this brand/product should be positioned vs competitors",
  "tone": "Communication tone (e.g. bold and empowering, warm and conversational)",
  "content_pillars": ["Pillar 1 theme", "Pillar 2 theme", "Pillar 3 theme", "Pillar 4 theme"],
  "cta": "Primary call-to-action phrase",
  "platform_tactics": {
    "platform_name": "Specific tactic for this platform as a plain string"
  },
  "hook_angles": ["Angle 1", "Angle 2", "Angle 3"],
  "success_metrics": ["Metric 1", "Metric 2", "Metric 3", "Metric 4"],
  "posting_frequency": "e.g. 5x per week Instagram, 3x LinkedIn",
  "budget_allocation": {
    "awareness": 40,
    "engagement": 35,
    "conversion": 25
  },
  "campaign_phases": [
    { "phase": "Launch", "duration": "Week 1-2", "focus": "..." },
    { "phase": "Scale",  "duration": "Week 3-6", "focus": "..." },
    { "phase": "Retain", "duration": "Week 7+",  "focus": "..." }
  ]
}`
}

// ─── Creatives prompt (Llama-3.1-70B) ────────────────────────────────────────
// Llama 3.1 responds well to role-play + clear output spec.
export function creativesPrompt(data, typeLabel, count) {
  return `You are an award-winning advertising copywriter. Generate ${count} ${typeLabel} variations. Return ONLY JSON.

Campaign Context:
- Campaign: ${data.name}
- Product/Service: ${data.product_service}
- Objective: ${data.objective}
- Target Audience: ${data.target_segment}
- Key Message: ${data.strategy?.key_message}
- Tone: ${data.strategy?.tone}
- CTA: ${data.strategy?.cta}
- Platforms: ${data.platforms?.join(', ')}

Rules for each variation:
1. Use a DIFFERENT psychological hook/angle from all others
2. Match the "${data.strategy?.tone ?? 'professional'}" tone exactly
3. Be direct, specific, and conversion-focused
4. No generic filler phrases ("In today's world", "Are you tired of")
5. Each must feel like it was written by a different copywriter

Return exactly this JSON (no other text):
{
  "creatives": [
    {
      "content": "The full creative text",
      "variant": "Short 2-3 word name for this variant",
      "angle": "The psychological hook used (e.g. Fear of Missing Out, Social Proof, Curiosity Gap)",
      "platform_fit": "Best platform(s) for this piece",
      "word_count": 0
    }
  ]
}`
}

// ─── Analytics prompt (DeepSeek-R1 reasoning model) ──────────────────────────
// R1 benefits from explicit "think step by step" instructions.
export function analyticsInsightPrompt(stats) {
  return `Think step by step through this marketing performance data, then give exactly 3 actionable insights.

DATA:
${JSON.stringify(stats, null, 2)}

REASONING STEPS:
1. Identify what the data shows (patterns, anomalies, trends)
2. Determine root causes behind each pattern
3. Derive specific, measurable recommendations

OUTPUT FORMAT:
Write 3 insights. Each insight must have:
- A bold title line starting with a number (e.g. "1. **Fix Your Platform Mix**")
- 2-3 sentences with specific numbers from the data
- One concrete action the team can take this week

Do not use generic advice. Reference exact numbers from the data. Be direct.`
}

// ─── Scoring reference phrases (used with bge embeddings) ────────────────────
export const HIGH_PERF_REFERENCES = [
  'powerful call to action that creates urgency and drives immediate conversions',
  'emotionally resonant headline that stops scrolling and demands attention',
  'crystal clear value proposition addressing customer pain points directly',
  'compelling social proof that builds instant trust and credibility',
  'scarcity and exclusivity messaging that motivates immediate action',
]
