import { CANVAS_H, CANVAS_W, WEBP_QUALITY } from '../shared/studioConfig'
import type { CornerRadii, PhotoTransform, WatermarkLayer } from './types'

export interface SceneDoc {
  photo: PhotoTransform | null
  layers: WatermarkLayer[]
}

const cache = new Map<string, HTMLImageElement>()
const pending = new Map<string, Promise<HTMLImageElement | null>>()

export function getCachedImage(src: string): HTMLImageElement | null {
  return cache.get(src) ?? null
}

/** Load once per src and keep the element for every later synchronous draw. */
export function preloadImage(src: string): Promise<HTMLImageElement | null> {
  const cached = cache.get(src)
  if (cached) return Promise.resolve(cached)
  const inFlight = pending.get(src)
  if (inFlight) return inFlight
  const promise = new Promise<HTMLImageElement | null>(resolve => {
    const img = new Image()
    img.onload = () => {
      cache.set(src, img)
      pending.delete(src)
      resolve(img)
    }
    img.onerror = () => {
      pending.delete(src)
      resolve(null)
    }
    img.src = src
  })
  pending.set(src, promise)
  return promise
}

function sceneSources(doc: SceneDoc): string[] {
  const sources = new Set<string>()
  if (doc.photo) sources.add(doc.photo.src)
  for (const layer of doc.layers) if (layer.visible) sources.add(layer.src)
  return [...sources]
}

export async function preloadScene(doc: SceneDoc): Promise<void> {
  await Promise.all(sceneSources(doc).map(preloadImage))
}

function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  corners: CornerRadii,
): void {
  // Clamp radii so adjacent corners never overlap.
  const maxR = Math.min(w, h) / 2
  let tl = Math.max(0, Math.min(corners.tl, maxR))
  let tr = Math.max(0, Math.min(corners.tr, maxR))
  let br = Math.max(0, Math.min(corners.br, maxR))
  let bl = Math.max(0, Math.min(corners.bl, maxR))
  const scaleW = Math.min(1, w / Math.max(1, tl + tr), w / Math.max(1, bl + br))
  const scaleH = Math.min(1, h / Math.max(1, tl + bl), h / Math.max(1, tr + br))
  const s = Math.min(scaleW, scaleH)
  tl *= s; tr *= s; br *= s; bl *= s

  ctx.beginPath()
  if (corners.curve === 'g2') {
    // G2 continuous-curvature (squircle) corners: extend lead-in by 1.28x (clamped to half-edge)
    const lead = (r: number, avail: number) => Math.min(r * 1.28, avail)
    const tlX = lead(tl, w / 2), tlY = lead(tl, h / 2)
    const trX = lead(tr, w / 2), trY = lead(tr, h / 2)
    const brX = lead(br, w / 2), brY = lead(br, h / 2)
    const blX = lead(bl, w / 2), blY = lead(bl, h / 2)
    const k = 0.45

    ctx.moveTo(x + tlX, y)
    ctx.lineTo(x + w - trX, y)
    if (tr > 0) ctx.bezierCurveTo(x + w - trX * k, y, x + w, y + trY * k, x + w, y + trY)
    ctx.lineTo(x + w, y + h - brY)
    if (br > 0) ctx.bezierCurveTo(x + w, y + h - brY * k, x + w - brX * k, y + h, x + w - brX, y + h)
    ctx.lineTo(x + blX, y + h)
    if (bl > 0) ctx.bezierCurveTo(x + blX * k, y + h, x, y + h - blY * k, x, y + h - blY)
    ctx.lineTo(x, y + tlY)
    if (tl > 0) ctx.bezierCurveTo(x, y + tlY * k, x + tlX * k, y, x + tlX, y)
  } else {
    ctx.moveTo(x + tl, y)
    ctx.lineTo(x + w - tr, y)
    if (tr > 0) ctx.arcTo(x + w, y, x + w, y + tr, tr)
    ctx.lineTo(x + w, y + h - br)
    if (br > 0) ctx.arcTo(x + w, y + h, x + w - br, y + h, br)
    ctx.lineTo(x + bl, y + h)
    if (bl > 0) ctx.arcTo(x, y + h, x, y + h - bl, bl)
    ctx.lineTo(x, y + tl)
    if (tl > 0) ctx.arcTo(x, y, x + tl, y, tl)
  }
  ctx.closePath()
}

function hasCornerRounding(corners?: CornerRadii): corners is CornerRadii {
  return Boolean(corners && (corners.tl > 0 || corners.tr > 0 || corners.br > 0 || corners.bl > 0))
}

/**
 * Draw the whole document synchronously. Preview and export both call this,
 * so the exported WebP is exactly what the canvas shows.
 */
export function drawScene(ctx: CanvasRenderingContext2D, doc: SceneDoc): void {
  ctx.save()
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H)

  if (doc.photo) {
    const img = getCachedImage(doc.photo.src)
    if (img) {
      ctx.save()
      if (hasCornerRounding(doc.photo.corners)) {
        traceRoundedRect(ctx, doc.photo.x, doc.photo.y, doc.photo.width, doc.photo.height, doc.photo.corners)
        ctx.clip()
      }
      ctx.drawImage(img, doc.photo.x, doc.photo.y, doc.photo.width, doc.photo.height)
      ctx.restore()
    }
  }

  for (const layer of doc.layers) {
    if (!layer.visible) continue
    const img = getCachedImage(layer.src)
    if (!img) continue
    ctx.save()
    ctx.globalAlpha = Math.min(1, Math.max(0, layer.opacity))
    ctx.translate(layer.x + layer.width / 2, layer.y + layer.height / 2)
    ctx.rotate(layer.rotation * Math.PI / 180)
    if (hasCornerRounding(layer.corners)) {
      traceRoundedRect(ctx, -layer.width / 2, -layer.height / 2, layer.width, layer.height, layer.corners)
      ctx.clip()
    }
    ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1)
    ctx.drawImage(img, -layer.width / 2, -layer.height / 2, layer.width, layer.height)
    ctx.restore()
  }

  ctx.restore()
}

/** Encode the document on a fresh offscreen canvas; never touches the preview canvas. */
export async function encodeScene(doc: SceneDoc): Promise<Blob> {
  await preloadScene(doc)
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS_W
  canvas.height = CANVAS_H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not create a 2D canvas.')
  drawScene(ctx, doc)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('This browser could not encode the canvas as WebP.'))
    }, 'image/webp', WEBP_QUALITY)
  })
}
