import { describe, expect, it } from 'vitest'
import { createAnnotationNode, createElementNode, createGroupNode } from './factories'
import { frameAround, groupMembers, nodeRect, rectBetween } from './geometry'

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
