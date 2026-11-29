import { describe, expect, it } from 'vitest'
import { createAnnotationNode, createElementNode, createGroupNode } from './factories'
import {
  alignRects,
  distributeRects,
  frameAround,
  groupMembers,
  nodeRect,
  rectBetween,
  snapPoint,
} from './geometry'

// Éléments mesurés 40×60, centrés sur leur position (nodeOrigin 0,5).
const element = (id: string, x: number, y: number) => ({
  ...createElementNode(id, { x, y }, { kind: 'actor', icon: 'person', label: id }),
  measured: { width: 40, height: 60 },
})
const frame = createGroupNode('g', { x: 0, y: 0, width: 300, height: 200 }, 'Groupe')

describe('geometry', () => {
  it('calcule le rectangle selon l’origine du nœud', () => {
    expect(nodeRect(element('a', 100, 100))).toEqual({ x: 80, y: 70, width: 40, height: 60 })
    expect(nodeRect(frame)).toEqual({ x: 0, y: 0, width: 300, height: 200 })
  })

  it('prend les éléments et annotations dont le centre est dans le cadre', () => {
    const note = {
      ...createAnnotationNode('n', { x: 250, y: 150 }, 'x'),
      measured: { width: 40, height: 20 },
    }
    const nodes = [
      frame,
      element('inside', 100, 100),
      element('edge', 300, 200), // centre exactement sur le bord : inclus
      element('outside', 400, 100),
      element('half', 310, 100), // déborde mais centre dehors
      note, // centre (270, 160) dedans
    ]
    expect([...groupMembers(frame, nodes)].sort()).toEqual(['edge', 'inside', 'n'])
  })

  it('prend un groupe imbriqué seulement s’il est entièrement inclus', () => {
    const inner = createGroupNode('inner', { x: 10, y: 10, width: 100, height: 100 }, 'A')
    const overlapping = createGroupNode('over', { x: 250, y: 10, width: 100, height: 100 }, 'B')
    expect([...groupMembers(frame, [frame, inner, overlapping])]).toEqual(['inner'])
  })
})

describe('frameAround', () => {
  it('englobe les rectangles avec une marge (plus haute en haut, pour le nom)', () => {
    expect(
      frameAround([
        { x: 0, y: 0, width: 40, height: 60 },
        { x: 200, y: 100, width: 40, height: 60 },
      ]),
    ).toEqual({ x: -24, y: -40, width: 288, height: 224 })
  })

  it('ne crée rien sans rectangle', () => {
    expect(frameAround([])).toBeNull()
  })

  it('normalise un rectangle tracé dans n’importe quel sens', () => {
    expect(rectBetween({ x: 50, y: 80 }, { x: 10, y: 20 })).toEqual({
      x: 10,
      y: 20,
      width: 40,
      height: 60,
    })
  })
})

describe('alignement et grille', () => {
  const rects = [
    { x: 0, y: 0, width: 40, height: 60 },
    { x: 100, y: 30, width: 80, height: 20 },
    { x: 300, y: 10, width: 40, height: 40 },
  ]

  it.each([
    ['left', [0, -100, -300], 'dx'],
    ['right', [300, 160, 0], 'dx'],
    ['center', [150, 30, -150], 'dx'],
    ['top', [0, -30, -10], 'dy'],
    ['bottom', [0, 10, 10], 'dy'],
    ['middle', [0, -10, 0], 'dy'],
  ] as const)('aligne : %s', (mode, expected, axis) => {
    expect(alignRects(rects, mode).map((delta) => delta[axis])).toEqual(expected)
  })

  it('répartit avec des espaces égaux, extrêmes immobiles', () => {
    const deltas = distributeRects(rects, 'horizontal')
    // Largeurs 40 + 80 + 40 sur 340 px : deux espaces de 90 px.
    expect(deltas.map((delta) => delta.dx)).toEqual([0, 30, 0])
    expect(distributeRects(rects.slice(0, 2), 'horizontal')).toEqual([
      { dx: 0, dy: 0 },
      { dx: 0, dy: 0 },
    ])
  })

  it('accroche un point à la grille', () => {
    expect(snapPoint({ x: 23, y: -9 })).toEqual({ x: 16, y: -16 })
  })
})
