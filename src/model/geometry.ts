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
