import type { CornerRadii, NamedWatermarkTemplate, SavedWatermarkLayer, WatermarkPreset } from '../components/types'

export const WATERMARK_PRESET_KEY = 'coc-studio-watermark-template-v1'
export const WATERMARK_TEMPLATES_KEY = 'coc-studio-watermark-templates-v1'

const MIN_SIZE = 20
const MAX_SIZE = 10000

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function parseLayer(value: unknown): SavedWatermarkLayer | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  const { src, label, x, y, width, height, rotation, opacity } = record
  // Only local public assets: no remote, protocol-relative or parent-relative paths.
  if (typeof src !== 'string' || !/^\/[^/\\]/.test(src) || src.includes('..')) return null
  if (typeof label !== 'string' || !label.trim()) return null
  if (!isFiniteNumber(x) || !isFiniteNumber(y)) return null
  if (!isFiniteNumber(width) || !isFiniteNumber(height)) return null
  if (width < MIN_SIZE || height < MIN_SIZE || width > MAX_SIZE || height > MAX_SIZE) return null
  if (!isFiniteNumber(rotation) || !isFiniteNumber(opacity)) return null
  if (opacity < 0 || opacity > 1) return null
  let corners: CornerRadii | undefined
  if (typeof record.corners === 'object' && record.corners !== null) {
    const c = record.corners as Record<string, unknown>
    if (isFiniteNumber(c.tl) && isFiniteNumber(c.tr) && isFiniteNumber(c.br) && isFiniteNumber(c.bl)) {
      corners = {
        tl: Math.max(0, c.tl),
        tr: Math.max(0, c.tr),
        br: Math.max(0, c.br),
        bl: Math.max(0, c.bl),
        curve: c.curve === 'g2' ? 'g2' : 'g1',
      }
    }
  }
  return {
    src, label, x, y, width, height, rotation, opacity,
    flipX: record.flipX === true,
    flipY: record.flipY === true,
    lockAspect: record.lockAspect !== false,
    ...(corners ? { corners } : {}),
  }
}

export function loadWatermarkPreset(): WatermarkPreset | null {
  try {
    const raw = window.localStorage.getItem(WATERMARK_PRESET_KEY)
    if (!raw) return null
    const data: unknown = JSON.parse(raw)
    if (typeof data !== 'object' || data === null) return null
    const record = data as Record<string, unknown>
    if (record.version !== 1 || !Array.isArray(record.layers)) return null
    const layers: SavedWatermarkLayer[] = []
    for (const entry of record.layers) {
      const layer = parseLayer(entry)
      if (!layer) return null
      layers.push(layer)
    }
    if (!layers.length) return null
    return { version: 1, savedAt: typeof record.savedAt === 'string' ? record.savedAt : '', layers }
  } catch {
    return null
  }
}

export function saveWatermarkPreset(layers: SavedWatermarkLayer[]): WatermarkPreset | null {
  if (!layers.length) return null
  const preset: WatermarkPreset = { version: 1, savedAt: new Date().toISOString(), layers }
  try {
    window.localStorage.setItem(WATERMARK_PRESET_KEY, JSON.stringify(preset))
    return preset
  } catch {
    return null
  }
}

export function clearWatermarkPreset(): void {
  try {
    window.localStorage.removeItem(WATERMARK_PRESET_KEY)
  } catch {
    // storage blocked; the in-memory template is still cleared by the caller
  }
}

function parseTemplateEntry(value: unknown, fallbackIndex: number): NamedWatermarkTemplate | null {
  if (typeof value !== 'object' || value === null) return null
  const r = value as Record<string, unknown>
  if (!Array.isArray(r.layers)) return null
  const layers: SavedWatermarkLayer[] = []
  for (const item of r.layers) {
    const parsed = parseLayer(item)
    if (parsed) layers.push(parsed)
  }
  if (!layers.length) return null
  const name = typeof r.name === 'string' && r.name.trim() ? r.name.trim() : `Template ${fallbackIndex + 1}`
  const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `tpl_${Date.now()}_${fallbackIndex}`
  const savedAt = typeof r.savedAt === 'string' ? r.savedAt : new Date().toISOString()
  return { id, name, savedAt, layers }
}

export function loadWatermarkTemplates(): NamedWatermarkTemplate[] {
  try {
    const raw = window.localStorage.getItem(WATERMARK_TEMPLATES_KEY)
    if (raw) {
      const data: unknown = JSON.parse(raw)
      if (Array.isArray(data)) {
        const list: NamedWatermarkTemplate[] = []
        data.forEach((item, idx) => {
          const parsed = parseTemplateEntry(item, idx)
          if (parsed) list.push(parsed)
        })
        return list
      }
    }
    // Migrate legacy single template if present
    const legacy = loadWatermarkPreset()
    if (legacy) {
      const migrated: NamedWatermarkTemplate[] = [{
        id: `tpl_legacy_${Date.now()}`,
        name: 'Default Template',
        savedAt: legacy.savedAt || new Date().toISOString(),
        layers: legacy.layers,
      }]
      saveWatermarkTemplates(migrated)
      return migrated
    }
    return []
  } catch {
    return []
  }
}

export function saveWatermarkTemplates(templates: NamedWatermarkTemplate[]): boolean {
  try {
    window.localStorage.setItem(WATERMARK_TEMPLATES_KEY, JSON.stringify(templates))
    return true
  } catch {
    return false
  }
}

export function parseImportedTemplates(jsonText: string): NamedWatermarkTemplate[] {
  try {
    const data: unknown = JSON.parse(jsonText)
    const items = Array.isArray(data) ? data : [data]
    const result: NamedWatermarkTemplate[] = []
    items.forEach((item, idx) => {
      const parsed = parseTemplateEntry(item, idx)
      if (parsed) {
        // Assign a fresh id so imports never collide with existing templates
        result.push({ ...parsed, id: `tpl_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}` })
      }
    })
    return result
  } catch {
    return []
  }
}
