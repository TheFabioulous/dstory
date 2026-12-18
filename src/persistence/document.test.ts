import { describe, expect, it } from 'vitest'
import {
  createActivityEdge,
  createAnnotationNode,
  createAssociationEdge,
  createElementNode,
  createGroupNode,
} from '../model/factories'
import { DEFAULT_ICON_SET } from '../model/iconSet'
import { isElement } from '../model/types'
import { fromDocument, parseDocument, toDocument, type DstoryDocument } from './document'

const meta = {
  id: 'story-1',
  title: 'Commande',
  createdAt: '2026-11-29T10:00:00.000Z',
  updatedAt: '2026-11-29T10:05:00.000Z',
}

const nodes = [
  {
    ...createElementNode('a', { x: 0, y: 0 }, { kind: 'actor', icon: 'person', label: 'Client' }),
    selected: true,
  },
  createElementNode(
    'd',
    { x: 200, y: 10 },
    { kind: 'workObject', icon: 'document', label: 'Commande' },
  ),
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
      groups: [],
      annotations: [],
      associations: [],
      iconSet: DEFAULT_ICON_SET,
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

  it('tire le type d’un élément de sa liste, pas de son icône (comme egon)', () => {
    const doc = valid()
    doc.workObjects.push({ id: 'p', icon: 'person', label: 'Badge', x: 0, y: 0 })
    doc.actors.push({ id: 'b', icon: 'book', label: 'Bibliothécaire', x: 0, y: 0 })
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const { nodes, edges } = fromDocument(parsed.document)
    const kinds = Object.fromEntries(nodes.map((n) => [n.id, isElement(n) && n.data.kind]))
    expect(kinds).toMatchObject({ p: 'workObject', b: 'actor' })
    expect(toDocument(meta, nodes, edges, parsed.document.iconSet)).toEqual(doc)
  })

  it('déduit le jeu d’icônes d’une ancienne story : défaut + icônes utilisées', () => {
    const doc = structuredClone(valid()) as Partial<DstoryDocument>
    delete doc.iconSet
    doc.workObjects!.push({ id: 'b', icon: 'book', label: 'Livre', x: 0, y: 0 })
    const parsed = parseDocument(doc)
    expect(parsed.ok && parsed.document.iconSet).toEqual({
      actors: DEFAULT_ICON_SET.actors,
      workObjects: [...DEFAULT_ICON_SET.workObjects, 'book'],
    })
  })

  it('garde le jeu d’icônes enregistré, sans doublon ni icône de repli (acteur et objet permis)', () => {
    const parsed = parseDocument({
      ...valid(),
      iconSet: { actors: ['book', 'otherActor', 'book'], workObjects: ['book', 'euro'] },
    })
    expect(parsed.ok && parsed.document.iconSet).toEqual({
      actors: ['book'],
      workObjects: ['book', 'euro'],
    })
  })

  it('conserve la couleur des éléments, cadres, annotations et activités, refuse une inconnue', () => {
    const doc = structuredClone(valid())
    doc.actors[0].color = 'red'
    doc.activities[0].color = 'green'
    doc.groups.push({ id: 'g', label: 'G', x: 0, y: 0, width: 100, height: 80, color: 'teal' })
    doc.annotations.push({ id: 'n', text: 'Note', x: 0, y: 0, color: 'pink' })
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const back = fromDocument(parsed.document)
    expect(toDocument(meta, back.nodes, back.edges, parsed.document.iconSet)).toEqual(doc)
    const bad = parseDocument({
      ...JSON.parse(JSON.stringify(doc)),
      actors: [{ ...doc.actors[0], color: 'fuchsia' }],
    })
    expect(bad.ok).toBe(false)
  })

  it('conserve les définitions du dictionnaire', () => {
    const doc = { ...structuredClone(valid()), definitions: { commande: 'Demande d’achat.' } }
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)))
    expect(parsed.ok && parsed.document.definitions).toEqual({ commande: 'Demande d’achat.' })
    expect(toDocument({ ...meta, definitions: doc.definitions }, [], []).definitions).toEqual(
      doc.definitions,
    )
  })

  it('conserve les caractéristiques de la story, et refuse une valeur inconnue', () => {
    const doc = {
      ...structuredClone(valid()),
      characteristics: {
        granularity: 'coarse' as const,
        time: 'toBe' as const,
        purity: 'digitalized' as const,
        start: 'Le client passe commande.',
        end: 'Le matériel est livré.',
      },
    }
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)))
    expect(parsed.ok && parsed.document.characteristics).toEqual(doc.characteristics)
    expect(
      parseDocument({ ...JSON.parse(JSON.stringify(doc)), characteristics: { time: 'hier' } }).ok,
    ).toBe(false)
  })

  it('refuse ce qui n’est pas un document DStory', () => {
    expect(parseDocument(null)).toEqual({ ok: false, error: 'Ce n’est pas un document DStory.' })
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

  it('conserve groupes, annotations et associations à l’aller-retour', () => {
    const fullNodes = [
      ...nodes,
      createGroupNode('g', { x: -20, y: -40, width: 300, height: 150 }, 'Commande'),
      createAnnotationNode('n', { x: 0, y: 200 }, 'À valider\navec le métier'),
    ]
    const fullEdges = [
      ...edges,
      createAssociationEdge('as', 'n', 'a'),
      createAssociationEdge('as2', 'n', 'g'),
    ]
    const doc = toDocument(meta, fullNodes, fullEdges)
    expect(doc.groups).toEqual([
      { id: 'g', label: 'Commande', x: -20, y: -40, width: 300, height: 150 },
    ])
    expect(doc.annotations).toEqual([{ id: 'n', text: 'À valider\navec le métier', x: 0, y: 200 }])
    expect(doc.associations).toEqual([
      { id: 'as', from: 'n', to: 'a' },
      { id: 'as2', from: 'n', to: 'g' },
    ])
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const back = fromDocument(parsed.document)
    expect(toDocument(meta, back.nodes, back.edges)).toEqual(doc)
  })

  it('accepte une ancienne story sans groupes ni annotations', () => {
    const old = structuredClone(valid()) as Record<string, unknown>
    delete old.groups
    delete old.annotations
    delete old.associations
    const parsed = parseDocument(old)
    expect(parsed.ok && parsed.document.groups).toEqual([])
  })

  it('refuse une association entre deux éléments', () => {
    const result = withChange((doc: any) => doc.associations.push({ id: 'z', from: 'a', to: 'd' }))
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain('une association doit relier une annotation')
  })
})
