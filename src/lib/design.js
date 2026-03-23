/**
 * Design tokens & gradient constants used across all components.
 */

export const colors = {
  bg:          '#0A0A0F',
  card:        '#12121A',
  cardHover:   '#1A1A26',
  border:      '#1E1E2E',
  borderLight: '#2A2A3E',
  accent:      '#7C3AED',
  accentHot:   '#EC4899',
  accentGold:  '#F59E0B',
  text:        '#E2E8F0',
  textMuted:   '#64748B',
  textDim:     '#94A3B8',
  green:       '#10B981',
  red:         '#EF4444',
  blue:        '#3B82F6',
}

export const gradients = {
  primary: 'linear-gradient(135deg, #7C3AED 0%, #EC4899 100%)',
  gold:    'linear-gradient(135deg, #F59E0B 0%, #EF4444 100%)',
  green:   'linear-gradient(135deg, #10B981 0%, #3B82F6 100%)',
  dark:    'linear-gradient(135deg, #12121A 0%, #1E1E2E 100%)',
}

export const CREATIVE_TYPES = [
  { type: 'ad_copy',  label: 'Ad Copy',        count: 3 },
  { type: 'caption',  label: 'Captions',        count: 5 },
  { type: 'headline', label: 'Headlines',       count: 4 },
  { type: 'cta',      label: 'CTAs',            count: 3 },
  { type: 'email',    label: 'Email Subjects',  count: 4 },
]

export const STATUS_COLORS = {
  planning:    colors.textMuted,
  in_progress: colors.blue,
  active:      colors.green,
  completed:   colors.accent,
  paused:      colors.accentGold,
}

export const TYPE_COLORS = {
  ad_copy:  colors.accent,
  caption:  colors.accentHot,
  headline: colors.blue,
  cta:      colors.green,
  email:    colors.accentGold,
}

export const PLATFORMS = ['Instagram','Facebook','Twitter','LinkedIn','TikTok','YouTube','Email']

export const OBJECTIVES = [
  { value: 'awareness',  label: 'Brand Awareness'     },
  { value: 'engagement', label: 'Engagement'           },
  { value: 'conversion', label: 'Conversion / Sales'   },
  { value: 'retention',  label: 'Customer Retention'   },
  { value: 'launch',     label: 'Product Launch'       },
]

export const BRAND_VOICES = [
  'professional','friendly','bold','playful','sophisticated','edgy','inspirational','witty',
]
