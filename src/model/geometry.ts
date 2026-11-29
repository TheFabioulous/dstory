import { isGroup, type DiagramNode } from './types'

export type Rect = { x: number; y: number; width: number; height: number }

/** Origine par défaut des nœuds (centre), cf. `nodeOrigin` du canvas ; groupes et annotations : coin. */
const DEFAULT_ORIGIN: [number, number] = [0.5, 0.5]

/** Rectangle d'un nœud dans le repère du diagramme (dimensions déclarées ou mesurées). */
export function nodeRect(node: DiagramNode): Rect {
  const width = node.width ?? node.measured?.width ?? 0
  const height = node.height ?? node.measured?.height ?? 0
  const [ox, oy] = node.origin ?? DEFAULT_ORIGIN
  return { x: node.position.x - width * ox, y: node.position.y - height * oy, width, height }
}

const center = (rect: Rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 })

const contains = (outer: Rect, point: { x: number; y: number }) =>
  point.x >= outer.x &&
  point.x <= outer.x + outer.width &&
  point.y >= outer.y &&
  point.y <= outer.y + outer.height

const encloses = (outer: Rect, inner: Rect) =>
  contains(outer, inner) && contains(outer, { x: inner.x + inner.width, y: inner.y + inner.height })

/**
 * Membres d'un groupe : éléments et annotations dont le centre est dans le cadre,
 * et groupes entièrement inclus. Calculé à la volée (pas de lien stocké).
 */
export function groupMembers(group: DiagramNode, nodes: DiagramNode[]): Set<string> {
  const frame = nodeRect(group)
  const members = new Set<string>()
  for (const node of nodes) {
    if (node.id === group.id) continue
    const rect = nodeRect(node)
    const inside = isGroup(node) ? encloses(frame, rect) : contains(frame, center(rect))
    if (inside) members.add(node.id)
  }
  return members
}

/** Marges d'un cadre créé autour d'éléments (plus haute en haut, pour son nom). */
export const FRAME_PADDING = { side: 24, top: 40 }

/** Cadre englobant des rectangles, avec ses marges ; `null` sans rectangle. */
export function frameAround(rects: Rect[]): Rect | null {
  if (rects.length === 0) return null
  const left = Math.min(...rects.map((r) => r.x))
  const top = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const bottom = Math.max(...rects.map((r) => r.y + r.height))
  const { side, top: topPadding } = FRAME_PADDING
  return {
    x: left - side,
    y: top - topPadding,
    width: right - left + side * 2,
    height: bottom - top + side + topPadding,
  }
}

/** Rectangle normalisé entre deux coins quelconques. */
export const rectBetween = (a: { x: number; y: number }, b: { x: number; y: number }): Rect => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x),
  height: Math.abs(a.y - b.y),
})

/** Pas de la grille magnétique (px du diagramme). */
export const GRID_SIZE = 16

/** Point accroché à la grille. */
export const snapPoint = (point: { x: number; y: number }, grid = GRID_SIZE) => ({
  x: Math.round(point.x / grid) * grid,
  y: Math.round(point.y / grid) * grid,
})

export type AlignMode = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom'
export type Delta = { dx: number; dy: number }

/** Déplacements alignant les rectangles sur un bord ou un axe de leur boîte englobante. */
export function alignRects(rects: Rect[], mode: AlignMode): Delta[] {
  if (rects.length === 0) return []
  const left = Math.min(...rects.map((r) => r.x))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const top = Math.min(...rects.map((r) => r.y))
  const bottom = Math.max(...rects.map((r) => r.y + r.height))
  return rects.map((r) => {
    switch (mode) {
      case 'left':
        return { dx: left - r.x, dy: 0 }
      case 'right':
        return { dx: right - (r.x + r.width), dy: 0 }
      case 'center':
        return { dx: (left + right) / 2 - (r.x + r.width / 2), dy: 0 }
      case 'top':
        return { dx: 0, dy: top - r.y }
      case 'bottom':
        return { dx: 0, dy: bottom - (r.y + r.height) }
      case 'middle':
        return { dx: 0, dy: (top + bottom) / 2 - (r.y + r.height / 2) }
    }
  })
}

/**
 * Déplacements répartissant les rectangles avec des espaces égaux entre eux, le long d'un axe ;
 * les deux extrêmes ne bougent pas. Moins de 3 rectangles : rien ne bouge.
 */
export function distributeRects(rects: Rect[], axis: 'horizontal' | 'vertical'): Delta[] {
  const none = rects.map(() => ({ dx: 0, dy: 0 }))
  if (rects.length < 3) return none
  const pos = (r: Rect) => (axis === 'horizontal' ? r.x : r.y)
  const size = (r: Rect) => (axis === 'horizontal' ? r.width : r.height)
  const order = rects.map((_, i) => i).sort((a, b) => pos(rects[a]) - pos(rects[b]))
  const first = rects[order[0]]
  const last = rects[order[order.length - 1]]
  const span = pos(last) + size(last) - pos(first)
  const gap = (span - rects.reduce((sum, r) => sum + size(r), 0)) / (rects.length - 1)
  let cursor = pos(first)
  for (const i of order) {
    const shift = cursor - pos(rects[i])
    none[i] = axis === 'horizontal' ? { dx: shift, dy: 0 } : { dx: 0, dy: shift }
    cursor += size(rects[i]) + gap
  }
  return none
}
