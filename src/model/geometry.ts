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
