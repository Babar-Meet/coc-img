// constants – repository structure mirrors
import { ALLOWED_CATEGORIES, BRANCH, RAW_URL_BASE, REPO_NAME, REPO_OWNER, TH_LEVELS, rawUrlForPath, sanitizeStem } from './shared/studioConfig'

export { BRANCH, REPO_NAME, REPO_OWNER, TH_LEVELS }
export const RAW_BASE = RAW_URL_BASE

export const BASES_SUBS = [...ALLOWED_CATEGORIES['Bases_img/home_village_bases'].subs]
export const ARMY_SUBS  = [...ALLOWED_CATEGORIES.army_img.subs]

// Map root categories to their sub-path patterns
export const CATEGORY_ROOTS: Record<string, { label: string; thPath: (th: string) => string; subs: string[] }> = {
  'Bases_img/home_village_bases': { label: ALLOWED_CATEGORIES['Bases_img/home_village_bases'].label, thPath: th => `Bases_img/home_village_bases/${th}`, subs: BASES_SUBS },
  'army_img':                     { label: ALLOWED_CATEGORIES.army_img.label,                     thPath: th => `army_img/${th}`,                     subs: ARMY_SUBS  },
}

export const WATERMARK_SOURCES = [
  { src: '/BabariyaMeet.webp',       label: 'BabariyaMeet Logo' },
  { src: '/splash_logo_padded.png',  label: 'Splash Logo (Padded)' },
  { src: '/splash_logo_round.png',   label: 'Splash Logo (Round)' },
  { src: '/app-icon.png',            label: 'App Icon' },
  { src: '/white-bg.png',            label: 'White Background' },
]

export function makeRawUrl(repoRelPath: string): string {
  return rawUrlForPath(repoRelPath)
}

export function randomId(n = 6): string {
  return Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')
}

export function sanitizeFilename(raw: string): string {
  return sanitizeStem(raw)
}
