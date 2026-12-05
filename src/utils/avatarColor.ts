function hashString(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

// MUI theme palette tones for "soft tinted" avatars — alpha(palette[tone].main,
// 0.15) bg + palette[tone].dark text. The single source of per-person avatar
// color across the app (TopBar, ActivityCenter, DealTable's Owner avatar all
// use this), so the same person reads as the same color everywhere.
export type Tone = 'primary' | 'secondary' | 'success' | 'warning' | 'info'
const TONES: Tone[] = ['primary', 'secondary', 'success', 'warning', 'info']

export function toneFor(id: string): Tone {
  return TONES[hashString(id) % TONES.length]
}
