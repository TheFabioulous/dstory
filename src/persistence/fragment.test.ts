import { describe, expect, it } from 'vitest'
import {
  createActivityEdge,
  createAnnotationNode,
  createAssociationEdge,
  createElementNode,
  createGroupNode,
} from '../model/factories'
import { isActivity, type DiagramEdge, type DiagramNode } from '../model/types'
import { instantiateFragment, parseFragment, readFragmentText, toFragment } from './fragment'

const measured = { width: 40, height: 60 }
const actor = (id: string, x: number, selected = true) => ({
  ...createElementNode(id, { x, y: 0 }, { kind: 'actor', icon: 'person', label: id }),
  measured,
  selected,
})
const object = (id: string, x: number, selected = true) => ({
  ...createElementNode(id, { x, y: 0 }, { kind: 'workObject', icon: 'book', label: id }),
  measured,
  selected,
})
const activity = (id: string, from: string, to: string, number: number | null) =>
  createActivityEdge(id, from, to, { label: id, number })

const roundTrip = (nodes: DiagramNode[], edges: DiagramEdge[]) => {
  const fragment = toFragment(nodes, edges)
  return fragment ? parseFragment(JSON.parse(JSON.stringify(fragment))) : null
}

describe('fragment', () => {
  it('ne garde que la sélection et les liens internes', () => {
    const nodes = [actor('a', 0), object('d', 200), object('x', 400, false)]
    const edges = [activity('e1', 'a', 'd', 1), activity('e2', 'a', 'x', 2)]
    const doc = roundTrip(nodes, edges)
    expect(doc?.actors.map((e) => e.id)).toEqual(['a'])
    expect(doc?.workObjects.map((e) => e.id)).toEqual(['d'])
    expect(doc?.activities.map((e) => e.id)).toEqual(['e1'])
  })

  it('emmène le contenu d’un cadre sélectionné, annotation et association comprises', () => {
    const frame = {
      ...createGroupNode('g', { x: -100, y: -100, width: 400, height: 200 }, 'G'),
      selected: true,
    }
    const note = { ...createAnnotationNode('n', { x: 150, y: -50 }, 'Note'), measured }
    const nodes = [
      frame,
      actor('a', 0, false),
      object('d', 200, false),
      note,
      object('loin', 900, false),
    ]
    const edges = [activity('e1', 'a', 'd', 1), createAssociationEdge('s', 'n', 'a')]
    const doc = roundTrip(nodes, edges)
    expect(doc?.groups).toHaveLength(1)
    expect([...doc!.actors, ...doc!.workObjects].map((e) => e.id).sort()).toEqual(['a', 'd'])
    expect(doc?.annotations).toHaveLength(1)
    expect(doc?.activities).toHaveLength(1)
    expect(doc?.associations).toHaveLength(1)
  })

  it('ne produit rien sans sélection', () => {
    expect(toFragment([actor('a', 0, false)], [])).toBeNull()
  })

  it('refuse ce qui n’est pas un fragment', () => {
    expect(parseFragment({ format: 'dstory' })).toBeNull()
    expect(readFragmentText('pas du json')).toBeNull()
    expect(
      readFragmentText(JSON.stringify({ format: 'dstory-fragment', version: 1, actors: 'x' })),
    ).toBeNull()
  })

  it('instancie avec de nouveaux ids, décalé, numéros repris à la suite', () => {
    const nodes = [actor('a', 0), object('d', 200), actor('b', 400)]
    const edges = [
      activity('e1', 'a', 'd', 3),
      activity('e2', 'd', 'b', null),
      activity('e3', 'b', 'd', 3),
      activity('e4', 'a', 'd', 5),
    ]
    const doc = roundTrip(nodes, edges)!
    let n = 0
    const pasted = instantiateFragment(doc, { x: 32, y: 32 }, 10, () => `new-${n++}`)
    expect(pasted.nodes.every((node) => node.id.startsWith('new-') && node.selected)).toBe(true)
    expect(
      pasted.nodes.find((node) => node.data && 'label' in node.data && node.data.label === 'a')
        ?.position,
    ).toEqual({ x: 32, y: 32 })
    const ids = new Set(pasted.nodes.map((node) => node.id))
    expect(pasted.edges.every((edge) => ids.has(edge.source) && ids.has(edge.target))).toBe(true)
    const numbers = pasted.edges.filter(isActivity).map((edge) => edge.data?.number)
    expect(numbers).toEqual([10, null, 10, 12])
  })

  it('garde la couleur au collage', () => {
    const base = actor('a', 0)
    const colored = { ...base, data: { ...base.data, color: 'pink' as const } }
    const doc = roundTrip([colored], [])!
    const pasted = instantiateFragment(doc, { x: 0, y: 0 }, 1)
    expect(pasted.nodes[0].data).toMatchObject({ color: 'pink' })
  })
})
