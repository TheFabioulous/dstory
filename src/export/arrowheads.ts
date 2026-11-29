type Point = { x: number; y: number }

/** Géométrie d'un marqueur SVG, lue sur l'élément `<marker>`. */
export type MarkerGeometry = {
  /** Points du dessin, dans le repère du marqueur (viewBox). */
  points: Point[]
  /** Taille du marqueur (markerWidth) rapportée à la largeur de sa viewBox. */
  scale: number
  refX: number
  refY: number
}

/**
 * Sommets de la pointe de flèche posée en `end`, orientée selon la direction `previous → end`
 * (équivalent de `orient="auto"`), à l'échelle du trait (`markerUnits="strokeWidth"`).
 */
export function arrowheadPoints(
  end: Point,
  previous: Point,
  marker: MarkerGeometry,
  strokeWidth: number,
): Point[] {
  const angle = Math.atan2(end.y - previous.y, end.x - previous.x)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const scale = marker.scale * strokeWidth
  return marker.points.map((point) => {
    const x = (point.x - marker.refX) * scale
    const y = (point.y - marker.refY) * scale
    return { x: end.x + x * cos - y * sin, y: end.y + x * sin + y * cos }
  })
}

export const parsePoints = (value: string): Point[] =>
  (value.match(/-?[\d.]+(?:e-?\d+)?/g) ?? [])
    .map(Number)
    .reduce<Point[]>(
      (points, n, i, all) => (i % 2 ? points : [...points, { x: n, y: all[i + 1] }]),
      [],
    )
    .filter((point) => Number.isFinite(point.y))

/** Lit la géométrie d'un `<marker>` (viewBox, markerWidth, refX/refY, polyline/polygon/path simple). */
export function markerGeometry(marker: Element): MarkerGeometry | null {
  const shape = marker.querySelector('polyline, polygon')
  if (!shape) return null
  const [, , viewBoxWidth] = (marker.getAttribute('viewBox') ?? '').split(/[\s,]+/).map(Number)
  const markerWidth = Number(marker.getAttribute('markerWidth') ?? 3)
  return {
    points: parsePoints(shape.getAttribute('points') ?? ''),
    scale: viewBoxWidth ? markerWidth / viewBoxWidth : 1,
    refX: Number(marker.getAttribute('refX') ?? 0),
    refY: Number(marker.getAttribute('refY') ?? 0),
  }
}

/**
 * Remplace les pointes de flèche (`marker-end`) par de vrais triangles dans le dessin : les
 * marqueurs SVG sont ignorés ou mal orientés par plusieurs outils (Figma, anciens Inkscape, Office).
 * À appeler sur un DOM mis en page (longueur des tracés nécessaire).
 */
export function bakeArrowheads(root: Element) {
  const doc = root.ownerDocument
  const win = doc.defaultView
  if (!win) return
  root.querySelectorAll<SVGPathElement>('path[marker-end]').forEach((path) => {
    const reference = /url\(["']?#([^"')]+)["']?\)/.exec(path.getAttribute('marker-end') ?? '')?.[1]
    const marker = reference ? doc.getElementById(reference) : null
    const geometry = marker ? markerGeometry(marker) : null
    path.removeAttribute('marker-end')
    if (!marker || !geometry || typeof path.getTotalLength !== 'function') return
    const length = path.getTotalLength()
    if (length === 0) return
    const end = path.getPointAtLength(length)
    const previous = path.getPointAtLength(Math.max(0, length - 1))
    const strokeWidth = Number.parseFloat(win.getComputedStyle(path).strokeWidth) || 1
    const shapeStyle = win.getComputedStyle(marker.querySelector('polyline, polygon')!)
    const polygon = doc.createElementNS('http://www.w3.org/2000/svg', 'polygon')
    polygon.setAttribute(
      'points',
      arrowheadPoints(end, previous, geometry, strokeWidth)
        .map((point) => `${point.x},${point.y}`)
        .join(' '),
    )
    polygon.setAttribute('fill', shapeStyle.fill)
    polygon.setAttribute('stroke', shapeStyle.stroke)
    polygon.setAttribute('stroke-linejoin', 'round')
    polygon.setAttribute('stroke-width', String(geometry.scale * strokeWidth))
    path.after(polygon)
  })
  // Les définitions de marqueurs ne servent plus.
  root.querySelectorAll('marker').forEach((marker) => marker.remove())
}
