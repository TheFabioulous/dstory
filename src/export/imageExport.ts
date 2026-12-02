import type { XYPosition } from '@xyflow/react'
import type { Factor } from '../model/characteristics'
import { nodeRect, type Rect } from '../model/geometry'
import type { DiagramNode } from '../model/types'
import { slugify } from '../persistence/storyFile'

export type ImageFormat = 'png' | 'svg'
export type ImageTheme = 'light' | 'dark'
export type ImageOptions = {
  format: ImageFormat
  theme: ImageTheme
  transparent: boolean
  /** Encart des caractéristiques en haut de l'image (si la story en a). */
  caption: boolean
}

export const DEFAULT_IMAGE_OPTIONS: ImageOptions = {
  format: 'png',
  theme: 'light',
  transparent: false,
  caption: true,
}

/** Contenu de l'encart (textes déjà traduits). */
export type ImageCaption = {
  title: string
  badges: { factor: Factor; label: string }[]
  lines: { label: string; text: string }[]
}

/** Marge autour du diagramme (px, à l'échelle 1). */
export const IMAGE_PADDING = 32
/** Côté maximal de l'image avant `pixelRatio` : au-delà, le diagramme est réduit. */
export const IMAGE_MAX_SIDE = 4096

/** Éléments d'interface à ne pas inclure dans l'image. */
const EXCLUDED_CLASSES = [
  'react-flow__handle',
  'react-flow__resize-control',
  'react-flow__node-toolbar',
]

export const imageFileName = (title: string, format: ImageFormat) => `${slugify(title)}.${format}`

/** Taille de l'image et transformation à appliquer au viewport pour cadrer `bounds`. */
export function imageFrame(bounds: Rect, padding = IMAGE_PADDING, maxSide = IMAGE_MAX_SIDE) {
  const fullWidth = bounds.width + 2 * padding
  const fullHeight = bounds.height + 2 * padding
  const scale = Math.min(1, maxSide / fullWidth, maxSide / fullHeight)
  return {
    width: Math.ceil(fullWidth * scale),
    height: Math.ceil(fullHeight * scale),
    transform: `translate(${(padding - bounds.x) * scale}px, ${(padding - bounds.y) * scale}px) scale(${scale})`,
  }
}

/** Union de rectangles (rectangle vide si la liste l'est). */
export function unionRect(rects: Rect[]): Rect {
  if (rects.length === 0) return { x: 0, y: 0, width: 0, height: 0 }
  const minX = Math.min(...rects.map((r) => r.x))
  const minY = Math.min(...rects.map((r) => r.y))
  const maxX = Math.max(...rects.map((r) => r.x + r.width))
  const maxY = Math.max(...rects.map((r) => r.y + r.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

/** Garde tout sauf les éléments d'interface (poignées, redimensionnement…) : à retirer de l'image. */
export const keepInImage = (node: HTMLElement) =>
  !(node.classList && EXCLUDED_CLASSES.some((name) => node.classList.contains(name)))

/**
 * Contour de tout ce qui est dessiné, dans le repère du diagramme : nœuds, tracés des activités
 * (les arcs courbés dépassent des éléments) et libellés. Mesuré dans le DOM (navigateur uniquement).
 */
export function contentBounds(
  viewport: HTMLElement,
  nodes: DiagramNode[],
  screenToFlow: (point: XYPosition) => XYPosition,
): Rect {
  const rects: Rect[] = nodes.filter((node) => !node.hidden).map(nodeRect)
  viewport.querySelectorAll<SVGGraphicsElement>('.react-flow__edge-path').forEach((path) => {
    const box = path.getBBox()
    rects.push({ x: box.x, y: box.y, width: box.width, height: box.height })
  })
  viewport.querySelectorAll<HTMLElement>('.react-flow__edgelabel-renderer > *').forEach((label) => {
    const box = label.getBoundingClientRect()
    const topLeft = screenToFlow({ x: box.left, y: box.top })
    const bottomRight = screenToFlow({ x: box.right, y: box.bottom })
    rects.push({
      x: topLeft.x,
      y: topLeft.y,
      width: bottomRight.x - topLeft.x,
      height: bottomRight.y - topLeft.y,
    })
  })
  return unionRect(rects)
}

export function downloadDataUrl(dataUrl: string, fileName: string) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = fileName
  link.click()
}
