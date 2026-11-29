import { Position } from '@xyflow/react'
import { describe, expect, it } from 'vitest'
import {
  arcParams,
  bendFromPoint,
  bendPoint,
  bentParams,
  edgeParams,
  offsetFrom,
  parallelOffset,
  siblingPlace,
} from './floating'

const box = (x: number, y: number) => ({ x, y, width: 40, height: 60 })

describe('edgeParams', () => {
  it('relie les bords qui se font face horizontalement', () => {
    const params = edgeParams(box(0, 0), box(200, 0))
    expect(params).toMatchObject({ sx: 40, sy: 30, tx: 200, ty: 30 })
    expect(params.sourcePos).toBe(Position.Right)
    expect(params.targetPos).toBe(Position.Left)
  })

  it('relie les bords qui se font face verticalement', () => {
    const params = edgeParams(box(0, 0), box(0, 200))
    expect(params).toMatchObject({ sx: 20, sy: 60, tx: 20, ty: 200 })
    expect(params.sourcePos).toBe(Position.Bottom)
    expect(params.targetPos).toBe(Position.Top)
  })
})

describe('offsetFrom', () => {
  it('décale vers l’extérieur du côté de départ', () => {
    expect(offsetFrom({ x: 10, y: 10 }, Position.Right, 16)).toEqual({ x: 26, y: 10 })
    expect(offsetFrom({ x: 10, y: 10 }, Position.Top, 16)).toEqual({ x: 10, y: -6 })
  })
})

describe('activités parallèles', () => {
  it('centre les décalages autour de l’axe', () => {
    expect(parallelOffset(0, 1)).toBe(0)
    expect([0, 1].map((i) => parallelOffset(i, 2))).toEqual([-24, 24])
    expect([0, 1, 2].map((i) => parallelOffset(i, 3))).toEqual([-48, 0, 48])
  })

  const a = { x: 0, y: 0, width: 40, height: 40 } // centre (20, 20)
  const b = { x: 200, y: 0, width: 40, height: 40 } // centre (220, 20)

  it('décale le sommet de l’arc d’environ `offset` px et part du bord des boîtes', () => {
    const arc = arcParams(a, b, 24, 1, 16)
    expect(arc.label.x).toBeCloseTo(120)
    // Les extrémités quittent les boîtes vers l'arc : le sommet est un peu au-delà de `offset`.
    const apex = Math.abs(arc.label.y - 20)
    expect(apex).toBeGreaterThan(24)
    expect(apex).toBeLessThan(32)
    expect(arc.path.startsWith('M ')).toBe(true)
    const [sx, sy] = arc.path.slice(2).split(' ')[0].split(',').map(Number)
    expect(sx).toBeCloseTo(40) // bord droit de a
    expect(sy).toBeGreaterThanOrEqual(0)
    expect(Math.hypot(arc.badge.x - sx, arc.badge.y - sy)).toBeCloseTo(16)
  })

  it('A → B et B → A partagent le même repère : décalages opposés = côtés opposés', () => {
    const forward = arcParams(a, b, -24, 1, 16) // A → B, 1er du groupe
    const backward = arcParams(b, a, 24, -1, 16) // B → A, 2e du groupe
    expect(Math.sign(forward.label.y - 20)).toBe(-Math.sign(backward.label.y - 20))
  })

  it('ne produit pas de NaN si les centres sont confondus', () => {
    const arc = arcParams(a, a, 24, 1, 16)
    expect(arc.path).not.toContain('NaN')
  })

  it('calcule la place d’une activité dans son groupe (dans les deux sens)', () => {
    const edges = [
      { id: '1', source: 'A', target: 'B' },
      { id: 'x', source: 'A', target: 'C' },
      { id: '2', source: 'B', target: 'A' },
      { id: '3', source: 'A', target: 'B' },
    ]
    expect(edges.map((e) => siblingPlace(edges, e))).toEqual([
      { index: 0, count: 3, normalSign: 1 },
      { index: 0, count: 1, normalSign: 1 },
      { index: 1, count: 3, normalSign: -1 },
      { index: 2, count: 3, normalSign: 1 },
    ])
  })
})

describe('courbure manuelle', () => {
  const a = { x: 0, y: 0, width: 40, height: 40 } // centre (20, 20)
  const b = { x: 200, y: 0, width: 40, height: 40 } // centre (220, 20)
  const startOf = (path: string) => path.slice(2).split(' ')[0].split(',').map(Number)

  it('passe exactement par le point de courbure et part du bord de la source', () => {
    const point = { x: 100, y: -40 }
    const bend = bendFromPoint(a, b, point)
    const bent = bentParams(a, b, bend, 16)
    expect(bent.label.x).toBeCloseTo(100)
    expect(bent.label.y).toBeCloseTo(-40)
    // Direction centre (20, 20) → (100, -40) : sortie par le bord droit de a, en (40, 5).
    const [sx, sy] = startOf(bent.path)
    expect(sx).toBeCloseTo(40)
    expect(sy).toBeCloseTo(5)
  })

  it('est relative aux éléments : elle suit quand on déplace la cible', () => {
    const bend = bendFromPoint(a, b, { x: 120, y: -30 }) // milieu de l'axe, 50 px au-dessus
    expect(bend.along).toBeCloseTo(0.5)
    expect(bend.offset).toBeCloseTo(-50)
    const moved = { ...b, x: 400 } // centre (420, 20)
    expect(bendPoint(a, moved, bend)).toEqual({ x: 220, y: -30 })
  })

  it('borne `along` pour rester entre les deux éléments', () => {
    expect(bendFromPoint(a, b, { x: -500, y: 20 }).along).toBe(0.05)
    expect(bendFromPoint(a, b, { x: 900, y: 20 }).along).toBe(0.95)
  })

  it('ne produit pas de NaN si les centres sont confondus', () => {
    const bend = bendFromPoint(a, a, { x: 50, y: 50 })
    expect(Number.isNaN(bend.along) || Number.isNaN(bend.offset)).toBe(false)
    expect(bentParams(a, a, bend, 16).path).not.toContain('NaN')
  })
})
