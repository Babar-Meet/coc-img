import { useRef, useState } from 'react'
import { Eye, EyeOff, Trash2, ChevronUp, ChevronDown, ChevronRight, FlipHorizontal, FlipVertical, Lock, Unlock, MousePointer, Hand, Undo2, Redo2, Bookmark, Save, Upload, Download } from 'lucide-react'
import type { CanvasTool, CornerCurve, CornerRadii, NamedWatermarkTemplate, PhotoTransform, SnapOptions, WatermarkLayer } from './types'
import { WATERMARK_SOURCES } from './constants'
import NumberField from './NumberField'
import { clampRotation, coverPlacement, MIN_LAYER_SIZE, normalizeAngle } from './canvasMath'

interface Props {
  photo: PhotoTransform | null
  photoSelected: boolean
  onUpdatePhoto: (patch: Partial<PhotoTransform>) => void
  layers: WatermarkLayer[]
  selectedId: string | null
  tool: CanvasTool
  snapOptions: SnapOptions
  onSnapOptionsChange: (patch: Partial<SnapOptions>) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  templates: NamedWatermarkTemplate[]
  canSavePreset: boolean
  onApplyTemplate: (template: NamedWatermarkTemplate) => void
  onSaveTemplate: (name: string) => void
  onDeleteTemplate: (id: string) => void
  onImportTemplates: (jsonText: string) => number
  onExportTemplates: () => void
  onToolChange: (tool: CanvasTool) => void
  onSelect: (id: string) => void
  onAdd: (src: string, label: string) => void
  onUpdate: (id: string, patch: Partial<WatermarkLayer>) => void
  onRemove: (id: string) => void
  onMoveUp: (id: string) => void
  onMoveDown: (id: string) => void
}

export default function LayerPanel({
  photo, photoSelected, onUpdatePhoto,
  layers, selectedId, tool, snapOptions, onSnapOptionsChange, canUndo, canRedo, onUndo, onRedo,
  templates, canSavePreset, onApplyTemplate, onSaveTemplate, onDeleteTemplate, onImportTemplates, onExportTemplates,
  onToolChange, onSelect, onAdd, onUpdate, onRemove, onMoveUp, onMoveDown,
}: Props) {
  const sel = layers.find(l => l.id === selectedId)
  const [transformOpen, setTransformOpen] = useState(true)
  const [templateName, setTemplateName] = useState('')
  const importInputRef = useRef<HTMLInputElement>(null)

  function commitWidth(v: number) {
    if (!sel) return
    if (sel.lockAspect && sel.width > 0) {
      const ratio = sel.height / sel.width
      onUpdate(sel.id, { width: v, height: Math.max(MIN_LAYER_SIZE, Math.round(v * ratio)) })
    } else {
      onUpdate(sel.id, { width: v })
    }
  }

  function commitHeight(v: number) {
    if (!sel) return
    if (sel.lockAspect && sel.height > 0) {
      const ratio = sel.width / sel.height
      onUpdate(sel.id, { height: v, width: Math.max(MIN_LAYER_SIZE, Math.round(v * ratio)) })
    } else {
      onUpdate(sel.id, { height: v })
    }
  }

  function commitPhotoWidth(v: number) {
    if (!photo) return
    const locked = photo.lockAspect ?? true
    if (locked && photo.width > 0) {
      const ratio = photo.height / photo.width
      onUpdatePhoto({ width: v, height: Math.max(MIN_LAYER_SIZE, Math.round(v * ratio)) })
    } else {
      onUpdatePhoto({ width: v })
    }
  }

  function commitPhotoHeight(v: number) {
    if (!photo) return
    const locked = photo.lockAspect ?? true
    if (locked && photo.height > 0) {
      const ratio = photo.width / photo.height
      onUpdatePhoto({ height: v, width: Math.max(MIN_LAYER_SIZE, Math.round(v * ratio)) })
    } else {
      onUpdatePhoto({ height: v })
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {/* Undo / redo — S14 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, padding: '5px 10px', borderBottom: '1px solid var(--border)', flexShrink: 0 }}>
        <button className="btn-icon" disabled={!canUndo} onClick={onUndo}
          title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={14} /></button>
        <button className="btn-icon" disabled={!canRedo} onClick={onRedo}
          title="Redo (Ctrl+Y)" aria-label="Redo"><Redo2 size={14} /></button>
        <span style={{ marginLeft: 'auto', fontSize: 9, letterSpacing: '.4px', color: 'var(--text-lo)', textTransform: 'uppercase' }}>History</span>
      </div>

      {/* Watermarks, tool and the layer list scroll together so none of them is clipped */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <div className="section-label">Watermarks</div>
            <div style={{ display: 'flex', gap: 3 }}>
              <input ref={importInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }}
                onChange={async e => {
                  const file = e.target.files?.[0]
                  if (!file) return
                  const text = await file.text()
                  onImportTemplates(text)
                  e.target.value = ''
                }} />
              <button className="btn-icon" title="Import templates (.json)" aria-label="Import templates"
                onClick={() => importInputRef.current?.click()}>
                <Upload size={12} />
              </button>
              <button className="btn-icon" disabled={!templates.length} title="Export all templates (.json)" aria-label="Export templates"
                onClick={onExportTemplates}>
                <Download size={12} />
              </button>
            </div>
          </div>

          {templates.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10, maxHeight: 130, overflowY: 'auto' }}>
              {templates.map(tpl => (
                <div key={tpl.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button className="btn-primary" onClick={() => onApplyTemplate(tpl)}
                    title={`Apply "${tpl.name}" (${tpl.layers.length} layers)`}
                    style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: 5, padding: '5px 8px', fontSize: 11, overflow: 'hidden' }}>
                    <Bookmark size={11} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tpl.name}</span>
                    <span style={{ marginLeft: 'auto', opacity: 0.75, fontSize: 10 }}>({tpl.layers.length})</span>
                  </button>
                  <button className="btn-icon danger" aria-label={`Delete ${tpl.name}`} title={`Delete ${tpl.name}`}
                    onClick={() => onDeleteTemplate(tpl.id)} style={{ border: '1px solid var(--border)', flexShrink: 0 }}>
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="section-label" style={{ marginBottom: 6 }}>Add watermark</div>
          <div style={{ display: 'flex', gap: 4 }}>
            {WATERMARK_SOURCES.map(ws => (
              <button key={ws.src} className="btn-ghost" title={ws.label} aria-label={`Add ${ws.label}`}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '4px 0' }}
                onClick={() => onAdd(ws.src, ws.label)}>
                <img src={ws.src} alt="" style={{ width: 24, height: 24, objectFit: 'contain', borderRadius: 3, background: '#0a0e17' }} />
              </button>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            <input type="text" value={templateName} onChange={e => setTemplateName(e.target.value)}
              placeholder="Template name..."
              style={{ flex: 1, minWidth: 0, fontSize: 11, padding: '4px 6px', borderRadius: 4, border: '1px solid var(--border)', background: 'var(--bg-base)', color: 'var(--text-hi)' }} />
            <button className="btn-ghost" disabled={!canSavePreset}
              onClick={() => { onSaveTemplate(templateName); setTemplateName('') }}
              title="Save current visible watermarks as a new template"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4, padding: '4px 8px', fontSize: 11, flexShrink: 0 }}>
              <Save size={12} /> Save
            </button>
          </div>
          {!canSavePreset && (
            <div style={{ marginTop: 5, fontSize: 10, color: 'var(--text-lo)' }}>Add a watermark first, then save it as a template.</div>
          )}
        </div>

        {/* Tool selector — S11 */}
        {layers.length > 0 && (
          <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
            <div className="section-label" style={{ marginBottom: 7 }}>Tool</div>
            <div style={{ display: 'flex', gap: 5 }}>
              <button
                className={tool === 'select' ? 'btn-primary' : 'btn-ghost'}
                title="Select (V) — drag layer body to move; drag handles to resize/rotate"
                onClick={() => onToolChange('select')}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '5px 0', fontSize: 11 }}>
                <MousePointer size={12} /> Select
              </button>
              <button
                className={tool === 'move' ? 'btn-primary' : 'btn-ghost'}
                title="Move (H) — drag always moves the layer under the pointer; no resize handles"
                onClick={() => onToolChange('move')}
                style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '5px 0', fontSize: 11 }}>
                <Hand size={12} /> Move
              </button>
            </div>
            <div style={{ marginTop: 5, fontSize: 10, color: 'var(--text-lo)' }}>
              V = Select · H = Move · Shift+drag inverts aspect lock
            </div>
          </div>
        )}

        {/* Snapping / Magnet & Free Flow checkboxes */}
        <div style={{ padding: '10px 14px', borderBottom: '1px solid var(--border)' }}>
          <div className="section-label" style={{ marginBottom: 6 }}>Snapping</div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-mid)', cursor: 'pointer', marginBottom: 4 }}>
            <input type="checkbox" checked={snapOptions.magnet}
              onChange={e => onSnapOptionsChange({ magnet: e.target.checked })} />
            <span>Magnet (hug edges){!snapOptions.magnet ? ' · Free Flow' : ''}</span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-mid)', cursor: 'pointer' }}>
            <input type="checkbox" checked={snapOptions.matchSize}
              onChange={e => onSnapOptionsChange({ matchSize: e.target.checked })} />
            <span>Snap matching W / H</span>
          </label>
        </div>

        <div style={{ padding: '10px 14px' }}>
          <div className="section-label" style={{ marginBottom: 8 }}>Layers ({layers.length})</div>
          {layers.length === 0 && <div style={{ color: 'var(--text-lo)', fontSize: 11, fontStyle: 'italic' }}>No watermark layers yet. Add one above, then drag it on the canvas.</div>}
          {[...layers].reverse().map(l => (
            <div key={l.id} onClick={() => onSelect(l.id)}
              style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 8px', borderRadius: 6, marginBottom: 3, background: l.id === selectedId ? 'var(--bg-hover)' : 'transparent', border: l.id === selectedId ? '1px solid var(--accent)' : '1px solid transparent', cursor: 'pointer' }}>
              <img src={l.src} alt="" style={{ width: 20, height: 20, objectFit: 'contain', background: '#0a0e17', borderRadius: 3, flexShrink: 0 }} />
              <span style={{ flex: 1, fontSize: 11, color: 'var(--text-mid)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.label}</span>
              <div style={{ display: 'flex', gap: 2 }}>
                <button className="btn-icon" onClick={e => { e.stopPropagation(); onMoveUp(l.id) }} aria-label="Move layer up"><ChevronUp size={12} /></button>
                <button className="btn-icon" onClick={e => { e.stopPropagation(); onMoveDown(l.id) }} aria-label="Move layer down"><ChevronDown size={12} /></button>
                <button className="btn-icon" onClick={e => { e.stopPropagation(); onUpdate(l.id, { visible: !l.visible }) }} aria-label={l.visible ? 'Hide layer' : 'Show layer'}>
                  {l.visible ? <Eye size={12} /> : <EyeOff size={12} style={{ color: 'var(--text-lo)' }} />}
                </button>
                <button className="btn-icon danger" onClick={e => { e.stopPropagation(); onRemove(l.id) }} aria-label="Remove layer"><Trash2 size={12} /></button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {photoSelected && photo && !sel && (
        <div style={{ borderTop: '1px solid var(--border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px 8px 8px' }}>
            <button className="btn-icon" onClick={() => setTransformOpen(open => !open)}
              aria-expanded={transformOpen} aria-label={transformOpen ? 'Collapse transform' : 'Expand transform'}
              title={transformOpen ? 'Collapse the transform fields' : 'Expand the transform fields'}>
              <ChevronRight size={13} style={{ transform: transformOpen ? 'rotate(90deg)' : 'none', transition: 'transform .12s' }} />
            </button>
            <div className="section-label">Image Transform</div>
            <button className="btn-ghost" style={{ marginLeft: 'auto', padding: '2px 7px', fontSize: 10 }}
              onClick={() => onUpdatePhoto({ ...coverPlacement(photo.naturalWidth, photo.naturalHeight) })}>
              Reset all
            </button>
          </div>
          {transformOpen && (() => {
            const locked = photo.lockAspect ?? true
            const initial = coverPlacement(photo.naturalWidth, photo.naturalHeight)
            return (
              <div style={{ padding: '0 14px 12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <NumberField label="X" value={photo.x} unit="px" step={1}
                  onCommit={v => onUpdatePhoto({ x: v })} onReset={() => onUpdatePhoto({ x: initial.x })} />
                <NumberField label="Y" value={photo.y} unit="px" step={1}
                  onCommit={v => onUpdatePhoto({ y: v })} onReset={() => onUpdatePhoto({ y: initial.y })} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <NumberField label="W" value={photo.width} unit="px" min={MIN_LAYER_SIZE} step={1}
                      onCommit={commitPhotoWidth}
                      onReset={() => onUpdatePhoto({ width: initial.width, height: locked ? Math.max(MIN_LAYER_SIZE, Math.round(initial.width * photo.height / photo.width)) : initial.height })} />
                  </div>
                  <button
                    className="btn-icon"
                    title={locked ? 'Aspect locked — click to unlock (free stretch)' : 'Aspect unlocked — click to lock'}
                    aria-label={locked ? 'Lock aspect ratio' : 'Unlock aspect ratio'}
                    onClick={() => onUpdatePhoto({ lockAspect: !locked })}
                    style={{ padding: 3, flexShrink: 0, color: locked ? 'var(--accent)' : 'var(--text-lo)' }}>
                    {locked ? <Lock size={12} /> : <Unlock size={12} />}
                  </button>
                </div>
                <NumberField label="H" value={photo.height} unit="px" min={MIN_LAYER_SIZE} step={1}
                  onCommit={commitPhotoHeight}
                  onReset={() => onUpdatePhoto({ height: initial.height, width: locked ? Math.max(MIN_LAYER_SIZE, Math.round(initial.height * photo.width / photo.height)) : initial.width })} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-mid)', cursor: 'pointer', marginTop: 2 }}>
                  <input type="checkbox" checked={!locked} onChange={e => onUpdatePhoto({ lockAspect: !e.target.checked })} />
                  Unlock aspect (free stretch)
                </label>
                <CornerRoundingControl corners={photo.corners} onChange={corners => onUpdatePhoto({ corners })} />
              </div>
            )
          })()}
        </div>
      )}

      {sel && (
        <div style={{ borderTop: '1px solid var(--border)', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 12px 8px 8px' }}>
            <button className="btn-icon" onClick={() => setTransformOpen(open => !open)}
              aria-expanded={transformOpen} aria-label={transformOpen ? 'Collapse transform' : 'Expand transform'}
              title={transformOpen ? 'Collapse the transform fields' : 'Expand the transform fields'}>
              <ChevronRight size={13} style={{ transform: transformOpen ? 'rotate(90deg)' : 'none', transition: 'transform .12s' }} />
            </button>
            <div className="section-label">Transform</div>
            <button className="btn-ghost" style={{ marginLeft: 'auto', padding: '2px 7px', fontSize: 10 }}
              onClick={() => onUpdate(sel.id, { ...sel.initial })}>
              Reset all
            </button>
          </div>
          {transformOpen && (
            <div style={{ padding: '0 14px 12px', display: 'flex', flexDirection: 'column', gap: 5 }}>
              <NumberField label="X" value={sel.x} unit="px" step={1}
                onCommit={v => onUpdate(sel.id, { x: v })} onReset={() => onUpdate(sel.id, { x: sel.initial.x })} />
              <NumberField label="Y" value={sel.y} unit="px" step={1}
                onCommit={v => onUpdate(sel.id, { y: v })} onReset={() => onUpdate(sel.id, { y: sel.initial.y })} />

              {/* Width / Height with lock-aspect toggle — S12 */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <NumberField label="W" value={sel.width} unit="px" min={MIN_LAYER_SIZE} step={1}
                    onCommit={commitWidth} onReset={() => onUpdate(sel.id, { width: sel.initial.width, height: sel.lockAspect ? Math.max(MIN_LAYER_SIZE, Math.round(sel.initial.width * sel.height / sel.width)) : sel.initial.height })} />
                </div>
                <button
                  className="btn-icon"
                  title={sel.lockAspect ? 'Aspect locked — click to unlock (free stretch)' : 'Aspect unlocked — click to lock'}
                  aria-label={sel.lockAspect ? 'Lock aspect ratio' : 'Unlock aspect ratio'}
                  onClick={() => onUpdate(sel.id, { lockAspect: !sel.lockAspect })}
                  style={{ padding: 3, flexShrink: 0, color: sel.lockAspect ? 'var(--accent)' : 'var(--text-lo)' }}>
                  {sel.lockAspect ? <Lock size={12} /> : <Unlock size={12} />}
                </button>
              </div>
              <NumberField label="H" value={sel.height} unit="px" min={MIN_LAYER_SIZE} step={1}
                onCommit={commitHeight} onReset={() => onUpdate(sel.id, { height: sel.initial.height, width: sel.lockAspect ? Math.max(MIN_LAYER_SIZE, Math.round(sel.initial.height * sel.width / sel.height)) : sel.initial.width })} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--text-mid)', cursor: 'pointer', marginTop: 2 }}>
                <input type="checkbox" checked={!sel.lockAspect} onChange={e => onUpdate(sel.id, { lockAspect: !e.target.checked })} />
                Unlock aspect (free stretch)
              </label>

              <NumberField label="Rotation" value={sel.rotation} unit="°" step={1}
                sanitize={clampRotation}
                onCommit={v => onUpdate(sel.id, { rotation: normalizeAngle(v) })} onReset={() => onUpdate(sel.id, { rotation: sel.initial.rotation })} />
              <NumberField label="Opacity" value={sel.opacity * 100} unit="%" min={0} max={100} step={1}
                onCommit={v => onUpdate(sel.id, { opacity: v / 100 })} onReset={() => onUpdate(sel.id, { opacity: sel.initial.opacity })} />
              <div style={{ display: 'flex', gap: 6, marginTop: 3 }}>
                <button className="btn-ghost" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }} onClick={() => onUpdate(sel.id, { flipX: !sel.flipX })}>
                  <FlipHorizontal size={13} /> Flip H
                </button>
                <button className="btn-ghost" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }} onClick={() => onUpdate(sel.id, { flipY: !sel.flipY })}>
                  <FlipVertical size={13} /> Flip V
                </button>
              </div>
              <CornerRoundingControl corners={sel.corners} onChange={corners => onUpdate(sel.id, { corners })} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

const DEFAULT_CORNERS: CornerRadii = { tl: 0, tr: 0, br: 0, bl: 0, curve: 'g1' }

function CornerRoundingControl({
  corners,
  onChange,
}: {
  corners?: CornerRadii
  onChange: (next: CornerRadii) => void
}) {
  const c = corners ?? DEFAULT_CORNERS
  const uniform = c.tl === c.tr && c.tr === c.br && c.br === c.bl ? c.tl : Math.max(c.tl, c.tr, c.br, c.bl)
  const setAll = (r: number) => onChange({ ...c, tl: r, tr: r, br: r, bl: r })
  const setPair = (pair: 'top' | 'bottom' | 'left' | 'right') => {
    const r = uniform > 0 ? uniform : 24
    if (pair === 'top') onChange({ ...c, tl: r, tr: r, br: 0, bl: 0 })
    else if (pair === 'bottom') onChange({ ...c, tl: 0, tr: 0, br: r, bl: r })
    else if (pair === 'left') onChange({ ...c, tl: r, tr: 0, br: 0, bl: r })
    else onChange({ ...c, tl: 0, tr: r, br: r, bl: 0 })
  }
  const setCurve = (curve: CornerCurve) => onChange({ ...c, curve })

  return (
    <div style={{ marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
        <span className="section-label" style={{ fontSize: 10 }}>Corners</span>
        <div style={{ display: 'flex', gap: 3 }}>
          <button
            className={c.curve === 'g1' ? 'btn-primary' : 'btn-ghost'}
            style={{ padding: '1px 6px', fontSize: 10 }}
            title="G1 circular corner arc"
            onClick={() => setCurve('g1')}>G1</button>
          <button
            className={c.curve === 'g2' ? 'btn-primary' : 'btn-ghost'}
            style={{ padding: '1px 6px', fontSize: 10 }}
            title="G2 continuous curvature (squircle)"
            onClick={() => setCurve('g2')}>G2</button>
        </div>
      </div>

      <NumberField label="All" value={uniform} unit="px" min={0} step={2}
        onCommit={setAll} onReset={() => setAll(0)} />

      <div style={{ display: 'flex', gap: 3 }}>
        <button className="btn-ghost" style={{ flex: 1, padding: '2px 0', fontSize: 9 }} onClick={() => setPair('top')} title="Round top 2 corners">Top</button>
        <button className="btn-ghost" style={{ flex: 1, padding: '2px 0', fontSize: 9 }} onClick={() => setPair('bottom')} title="Round bottom 2 corners">Bot</button>
        <button className="btn-ghost" style={{ flex: 1, padding: '2px 0', fontSize: 9 }} onClick={() => setPair('left')} title="Round left 2 corners">Left</button>
        <button className="btn-ghost" style={{ flex: 1, padding: '2px 0', fontSize: 9 }} onClick={() => setPair('right')} title="Round right 2 corners">Right</button>
        <button className="btn-ghost" style={{ flex: 1, padding: '2px 0', fontSize: 9 }} onClick={() => setAll(0)} title="Reset all corners to 0">0</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
        <NumberField label="TL" value={c.tl} unit="px" min={0} step={2}
          onCommit={v => onChange({ ...c, tl: v })} onReset={() => onChange({ ...c, tl: 0 })} />
        <NumberField label="TR" value={c.tr} unit="px" min={0} step={2}
          onCommit={v => onChange({ ...c, tr: v })} onReset={() => onChange({ ...c, tr: 0 })} />
        <NumberField label="BL" value={c.bl} unit="px" min={0} step={2}
          onCommit={v => onChange({ ...c, bl: v })} onReset={() => onChange({ ...c, bl: 0 })} />
        <NumberField label="BR" value={c.br} unit="px" min={0} step={2}
          onCommit={v => onChange({ ...c, br: v })} onReset={() => onChange({ ...c, br: 0 })} />
      </div>
    </div>
  )
}
