// Shared types for the CoC Studio

export type TabId = 'editor' | 'library' | 'publish'

/** Active pointer tool on the canvas: Select manages handles, Move only drags. */
export type CanvasTool = 'select' | 'move'

/** Values captured when a watermark layer is added; per-field reset restores from here. */
export interface LayerSnapshot {
  x: number
  y: number
  width: number
  height: number
  rotation: number
  opacity: number
}

export type CornerCurve = 'g1' | 'g2'

export interface CornerRadii {
  tl: number
  tr: number
  br: number
  bl: number
  curve: CornerCurve
}

export interface SnapOptions {
  /** Magnet mode: snap nearby edges together so layers hug each other (false = Free Flow). */
  magnet: boolean
  /** Snap width/height to match other layers' dimensions when resizing. */
  matchSize: boolean
}

export interface WatermarkLayer {
  id: string
  src: string
  label: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  opacity: number
  visible: boolean
  flipX: boolean
  flipY: boolean
  /** Keep width/height proportional on handle drags and typed sizes. Per layer, not part of `initial`. */
  lockAspect: boolean
  /** Optional per-corner rounding (tl, tr, br, bl) with G1 (circular) or G2 (squircle) curve. */
  corners?: CornerRadii
  initial: LayerSnapshot
}

/** One watermark as stored in the saved template: no id, no initial snapshot, no visibility. */
export interface SavedWatermarkLayer {
  src: string
  label: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  opacity: number
  flipX: boolean
  flipY: boolean
  lockAspect: boolean
  corners?: CornerRadii
}

/** The single saved watermark template, kept in localStorage. */
export interface WatermarkPreset {
  version: 1
  savedAt: string
  layers: SavedWatermarkLayer[]
}

/** A named watermark template in the multi-template library. */
export interface NamedWatermarkTemplate {
  id: string
  name: string
  savedAt: string
  layers: SavedWatermarkLayer[]
}

/** The phone screenshot placed on the fixed 1600x800 document. */
export interface PhotoTransform {
  src: string
  naturalWidth: number
  naturalHeight: number
  x: number
  y: number
  width: number
  height: number
  /** Keep width/height proportional on handle drags and typed sizes. Defaults to true. */
  lockAspect?: boolean
  /** Optional per-corner rounding (tl, tr, br, bl) with G1 (circular) or G2 (squircle) curve. */
  corners?: CornerRadii
}

export type Selection = { kind: 'layer'; id: string } | { kind: 'photo' } | null

export interface FolderPath {
  root: string
  th: string
  sub: string
}

export interface LibraryItem {
  path: string
  filename: string
  rawUrl: string
  note: string
  tags: string[]
  addedAt: string
}

export type HttpStatus = 'unchecked' | 'ok' | 'missing' | 'checking'
