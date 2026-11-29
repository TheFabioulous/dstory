import { Position, type InternalNode } from '@xyflow/react'

export type Box = { x: number; y: number; width: number; height: number }

const center = (box: Box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

/** Point où la droite reliant les centres de `box` et `other` coupe le bord de `box`. */
export function intersection(box: Box, other: Box) {
  const w = box.width / 2
  const h = box.height / 2
  const { x: x2, y: y2 } = center(box)
  const { x: x1, y: y1 } = center(other)
  const xx1 = (x1 - x2) / (2 * w) - (y1 - y2) / (2 * h)
  const yy1 = (x1 - x2) / (2 * w) + (y1 - y2) / (2 * h)
  const a = 1 / (Math.abs(xx1) + Math.abs(yy1) || 1)
  const xx3 = a * xx1
  const yy3 = a * yy1
  return { x: w * (xx3 + yy3) + x2, y: h * (-xx3 + yy3) + y2 }
}

/** Côté de `box` sur lequel se trouve `point` (utile pour orienter la courbe de Bézier). */
export function sideOf(box: Box, point: { x: number; y: number }): Position {
  if (point.x <= box.x + 1) return Position.Left
  if (point.x >= box.x + box.width - 1) return Position.Right
  if (point.y <= box.y + 1) return Position.Top
  return Position.Bottom
}

export function edgeParams(source: Box, target: Box) {
  const s = intersection(source, target)
  const t = intersection(target, source)
  return {
    sx: s.x,
    sy: s.y,
    tx: t.x,
    ty: t.y,
    sourcePos: sideOf(source, s),
    targetPos: sideOf(target, t),
  }
}

/** Boîte absolue d'un nœud mesuré ; `positionAbsolute` intègre déjà `nodeOrigin`. */
export function boxOf(node: InternalNode | undefined): Box | null {
  const width = node?.measured.width
  const height = node?.measured.height
  if (!node || !width || !height) return null
  return { ...node.internals.positionAbsolute, width, height }
}

const DIRECTIONS: Record<Position, { x: number; y: number }> = {
  [Position.Left]: { x: -1, y: 0 },
  [Position.Right]: { x: 1, y: 0 },
  [Position.Top]: { x: 0, y: -1 },
  [Position.Bottom]: { x: 0, y: 1 },
}

/** Point situé à `distance` de `point`, vers l'extérieur du côté `side` (départ de la courbe). */
export function offsetFrom(point: { x: number; y: number }, side: Position, distance: number) {
  const direction = DIRECTIONS[side]
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance }
}

/** Écart (px) entre les sommets de deux arcs voisins reliant la même paire d'éléments. */
export const PARALLEL_SPACING = 48

/** Décalage de l'arc n° `index` parmi `count` : centré autour de l'axe (0 pour une activité seule). */
export const parallelOffset = (index: number, count: number, spacing = PARALLEL_SPACING) =>
  (index - (count - 1) / 2) * spacing

type Point = { x: number; y: number }

/**
 * Arc (courbe quadratique) entre deux boîtes, dont le sommet est à environ `offset` px de l'axe des centres.
 * `normalSign` (±1) oriente la normale dans un repère commun aux deux sens A → B et B → A.
 * `badgeDistance` : distance du départ à laquelle placer la pastille de numéro.
 */
export function arcParams(
  source: Box,
  target: Box,
  offset: number,
  normalSign: 1 | -1,
  badgeDistance: number,
) {
  const s = center(source)
  const t = center(target)
  const dx = t.x - s.x
  const dy = t.y - s.y
  const length = Math.hypot(dx, dy)
  const normal = length === 0 ? { x: 0, y: -1 } : { x: -dy / length, y: dx / length }
  const n = { x: normal.x * normalSign, y: normal.y * normalSign }
  const control = { x: (s.x + t.x) / 2 + n.x * 2 * offset, y: (s.y + t.y) / 2 + n.y * 2 * offset }

  const point: Box = { ...control, width: 0, height: 0 }
  const start = intersection(source, point)
  const end = intersection(target, point)

  // Point de la courbe quadratique à t = 0,5.
  const label: Point = {
    x: 0.25 * start.x + 0.5 * control.x + 0.25 * end.x,
    y: 0.25 * start.y + 0.5 * control.y + 0.25 * end.y,
  }
  const tx = control.x - start.x
  const ty = control.y - start.y
  const tangentLength = Math.hypot(tx, ty) || 1
  const badge: Point = {
    x: start.x + (tx / tangentLength) * badgeDistance,
    y: start.y + (ty / tangentLength) * badgeDistance,
  }

  return {
    path: `M ${start.x},${start.y} Q ${control.x},${control.y} ${end.x},${end.y}`,
    label,
    badge,
  }
}

/**
 * Place d'un edge parmi ceux qui relient la même paire d'éléments (dans les deux sens),
 * dans l'ordre du tableau. `normalSign` : +1 si l'edge va du plus petit id vers le plus grand.
 */
export function siblingPlace(
  edges: { id: string; source: string; target: string }[],
  edge: { id: string; source: string; target: string },
) {
  const [a, b] = [edge.source, edge.target].sort()
  const siblings = edges.filter(
    (other) =>
      (other.source === a && other.target === b) || (other.source === b && other.target === a),
  )
  return {
    index: Math.max(
      0,
      siblings.findIndex((other) => other.id === edge.id),
    ),
    count: Math.max(1, siblings.length),
    normalSign: (edge.source === a ? 1 : -1) as 1 | -1,
  }
}

const BEND_ALONG_MIN = 0.05
const BEND_ALONG_MAX = 0.95

/** Repère d'une activité : centre source, vecteur axe et normale unitaire. */
function frame(source: Box, target: Box) {
  const s = center(source)
  const t = center(target)
  const axis = { x: t.x - s.x, y: t.y - s.y }
  const length = Math.hypot(axis.x, axis.y)
  const normal = length === 0 ? { x: 0, y: -1 } : { x: -axis.y / length, y: axis.x / length }
  return { s, axis, length, normal }
}

/** Point de passage d'une courbure manuelle (sommet de la courbe). */
export function bendPoint(source: Box, target: Box, bend: { along: number; offset: number }) {
  const { s, axis, normal } = frame(source, target)
  return {
    x: s.x + axis.x * bend.along + normal.x * bend.offset,
    y: s.y + axis.y * bend.along + normal.y * bend.offset,
  }
}

/** Inverse de `bendPoint` : courbure qui fait passer l'activité par `point`. */
export function bendFromPoint(source: Box, target: Box, point: Point) {
  const { s, axis, length, normal } = frame(source, target)
  const dx = point.x - s.x
  const dy = point.y - s.y
  const along = length === 0 ? 0.5 : (dx * axis.x + dy * axis.y) / (length * length)
  return {
    along: Math.min(BEND_ALONG_MAX, Math.max(BEND_ALONG_MIN, along)),
    offset: dx * normal.x + dy * normal.y,
  }
}

/** Courbe quadratique passant exactement par le point de courbure (à t = 0,5). */
export function bentParams(
  source: Box,
  target: Box,
  bend: { along: number; offset: number },
  badgeDistance: number,
) {
  const apex = bendPoint(source, target, bend)
  const apexBox: Box = { ...apex, width: 0, height: 0 }
  const start = intersection(source, apexBox)
  const end = intersection(target, apexBox)
  const control = { x: 2 * apex.x - (start.x + end.x) / 2, y: 2 * apex.y - (start.y + end.y) / 2 }
  const tx = control.x - start.x
  const ty = control.y - start.y
  const tangentLength = Math.hypot(tx, ty) || 1
  return {
    path: `M ${start.x},${start.y} Q ${control.x},${control.y} ${end.x},${end.y}`,
    label: apex,
    badge: {
      x: start.x + (tx / tangentLength) * badgeDistance,
      y: start.y + (ty / tangentLength) * badgeDistance,
    },
  }
}
