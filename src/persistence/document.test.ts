import { describe, expect, it } from 'vitest'
import { createActivityEdge, createElementNode } from '../model/factories'
import { fromDocument, parseDocument, toDocument, type DstoryDocument } from './document'

const meta = {
  id: 'story-1',
  title: 'Commande',
  createdAt: '2026-11-29T10:00:00.000Z',
  updatedAt: '2026-11-29T10:05:00.000Z',
}

const nodes = [
  {
    ...createElementNode('a', { x: 0, y: 0 }, { icon: 'person' as const, label: 'Client' }),
    selected: true,
  },
  createElementNode('d', { x: 200, y: 10 }, { icon: 'document' as const, label: 'Commande' }),
]
const edges = [createActivityEdge('e', 'a', 'd', { label: 'envoie', number: 1 })]

const valid = (): DstoryDocument => toDocument(meta, nodes, edges)
const withChange = (change: (doc: Record<string, unknown>) => void) => {
  const doc = structuredClone(valid()) as unknown as Record<string, unknown>
  change(doc)
  return parseDocument(doc)
}

describe('document', () => {
  it('sépare acteurs et objets, sans état de sélection', () => {
    expect(valid()).toEqual({
      format: 'dstory',
      version: 1,
      ...meta,
      actors: [{ id: 'a', icon: 'person', label: 'Client', x: 0, y: 0 }],
      workObjects: [{ id: 'd', icon: 'document', label: 'Commande', x: 200, y: 10 }],
      activities: [{ id: 'e', from: 'a', to: 'd', number: 1, label: 'envoie' }],
    })
  })

  it('fait l’aller-retour document → diagramme → document', () => {
    const parsed = parseDocument(JSON.parse(JSON.stringify(valid())))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const back = fromDocument(parsed.document)
    expect(back.nodes.map((n) => n.selected)).toEqual([undefined, undefined])
    expect(back.edges[0].markerEnd).toBeDefined()
    expect(toDocument(meta, back.nodes, back.edges)).toEqual(valid())
  })

  it('refuse ce qui n’est pas un document dstory', () => {
    expect(parseDocument(null)).toEqual({ ok: false, error: 'Ce n’est pas un document dstory.' })
    expect(parseDocument({ format: 'egon' }).ok).toBe(false)
  })

  it('refuse une version non supportée', () => {
    expect(withChange((doc) => (doc.version = 2))).toEqual({
      ok: false,
      error: 'Version de document non supportée (2).',
    })
  })

  it.each([
    ['icône inconnue', (doc: any) => (doc.actors[0].icon = 'dragon'), 'actors.0.icon'],
    [
      'acteur rangé dans les objets',
      (doc: any) => doc.workObjects.push({ ...doc.actors[0], id: 'x' }),
      "n'est pas un objet",
    ],
    ['activité orpheline', (doc: any) => (doc.activities[0].to = 'nope'), 'élément inexistant'],
    [
      'objet → objet',
      (doc: any) => {
        doc.workObjects.push({ id: 'm', icon: 'mail', label: 'Mail', x: 0, y: 0 })
        doc.activities.push({ id: 'f', from: 'd', to: 'm', number: null, label: '' })
      },
      'relier un acteur et un objet',
    ],
    ['numéro 0', (doc: any) => (doc.activities[0].number = 0), 'activities.0.number'],
    ['id en double', (doc: any) => (doc.workObjects[0].id = 'a'), 'id en double'],
  ])('refuse : %s', (_, change, expected) => {
    const result = withChange(change)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain(expected)
  })

  it('retire les liaisons acteur → acteur des anciennes stories et le signale', () => {
    const result = withChange((doc: any) => {
      doc.actors.push({ id: 'g', icon: 'group', label: 'Groupe', x: 0, y: 0 })
      doc.activities.push({ id: 'h', from: 'a', to: 'g', number: 2, label: '' })
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.activities.map((a) => a.id)).toEqual(['e'])
    expect(result.repairs).toEqual([
      '1 liaison acteur → acteur retirée (une activité doit passer par un objet).',
    ])
  })

  it('ne répare rien sur un document valide', () => {
    const result = parseDocument(valid())
    expect(result.ok && result.repairs).toEqual([])
  })

  it('conserve la courbure manuelle à l’aller-retour', () => {
    const bentEdges = [
      createActivityEdge('e', 'a', 'd', {
        label: 'envoie',
        number: 1,
        bend: { along: 0.3, offset: -42 },
      }),
    ]
    const doc = toDocument(meta, nodes, bentEdges)
    expect(doc.activities[0].bend).toEqual({ along: 0.3, offset: -42 })
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(fromDocument(parsed.document).edges[0].data?.bend).toEqual({ along: 0.3, offset: -42 })
    // Sans courbure, le champ est absent du document.
    expect('bend' in valid().activities[0]).toBe(false)
  })

  it('refuse une courbure hors bornes', () => {
    const result = withChange((doc: any) => (doc.activities[0].bend = { along: 2, offset: 0 }))
    expect(result.ok).toBe(false)
  })
})
