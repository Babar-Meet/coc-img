import { useCallback, useState } from 'react'
import type { NamedWatermarkTemplate, SavedWatermarkLayer } from '../components/types'
import {
  loadWatermarkTemplates,
  parseImportedTemplates,
  saveWatermarkTemplates,
} from '../lib/watermarkPreset'

/** Named watermark templates, persisted in localStorage. */
export function useWatermarkPreset() {
  const [templates, setTemplates] = useState<NamedWatermarkTemplate[]>(() => loadWatermarkTemplates())

  const addTemplate = useCallback((name: string, layers: SavedWatermarkLayer[]) => {
    if (!layers.length) return false
    const cleanName = name.trim() || `Template ${templates.length + 1}`
    const next: NamedWatermarkTemplate = {
      id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      savedAt: new Date().toISOString(),
      layers,
    }
    const updated = [next, ...templates]
    saveWatermarkTemplates(updated)
    setTemplates(updated)
    return true
  }, [templates])

  const removeTemplate = useCallback((id: string) => {
    setTemplates(prev => {
      const updated = prev.filter(t => t.id !== id)
      saveWatermarkTemplates(updated)
      return updated
    })
  }, [])

  const importTemplates = useCallback((jsonText: string) => {
    const imported = parseImportedTemplates(jsonText)
    if (!imported.length) return 0
    setTemplates(prev => {
      const updated = [...imported, ...prev]
      saveWatermarkTemplates(updated)
      return updated
    })
    return imported.length
  }, [])

  return { templates, addTemplate, removeTemplate, importTemplates }
}
