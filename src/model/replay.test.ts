import { describe, expect, it } from 'vitest'
import {
  createActivityEdge,
  createAnnotationNode,
  createAssociationEdge,
  createElementNode,
  createGroupNode,
} from './factories'
import { replaySteps, replayView } from './replay'
import type { IconKey } from './types'

const kindFor = (icon: IconKey) =>
  ['person', 'group', 'system'].includes(icon) ? ('actor' as const) : ('workObject' as const)
const node = (id: string, icon: IconKey, x = 0, y = 0) =>
  createElementNode(id, { x, y }, { kind: kindFor(icon), icon, label: id })
const edge = (id: string, from: string, to: string, number: number | null) =>
  createActivityEdge(id, from, to, { label: id, number })

// Client ─1→ Commande ─→ Vendeur ; Vendeur ─5→ Stock ; Client ─5→ Facture ; Vendeur ─2→ Mail
const nodes = [
  node('client', 'person'),
  node('vendeur', 'person'),
  node('commande', 'document'),
  node('stock', 'database'),
  node('facture', 'document'),
  node('mail', 'mail'),
  node('seul', 'group'),
]
const edges = [
  edge('e1', 'client', 'commande', 1),
  edge('e1b', 'commande', 'vendeur', null),
  edge('e5', 'vendeur', 'stock', 5),
  edge('e5b', 'client', 'facture', 5),
  edge('e2', 'vendeur', 'mail', 2),
]

describe('replaySteps', () => {
  it('une étape par numéro distinct, numéros partagés dans la même étape', () => {
    const steps = replaySteps(edges)
    expect(steps.count).toBe(3) // 1, 2, 5
    expect(steps.stepOfEdge.get('e1')).toBe(1)
    expect(steps.stepOfEdge.get('e2')).toBe(2)
    expect(steps.stepOfEdge.get('e5')).toBe(3)
    expect(steps.stepOfEdge.get('e5b')).toBe(3)
  })

  it('rattache objet → acteur à l’étape de l’activité qui arrive sur l’objet', () => {
    expect(replaySteps(edges).stepOfEdge.get('e1b')).toBe(1)
  })

  it('place une activité objet → acteur orpheline à la dernière étape', () => {
    const steps = replaySteps([...edges, edge('x', 'mail', 'client', null)])
    // « mail » reçoit l'activité n°2 : étape 2. Un objet sans arrivée va à la fin :
    expect(steps.stepOfEdge.get('x')).toBe(2)
    const orphan = replaySteps([...edges, edge('y', 'stock2', 'client', null)])
    expect(orphan.stepOfEdge.get('y')).toBe(3)
  })

  it('aucune étape sans activité numérotée', () => {
    expect(replaySteps([]).count).toBe(0)
  })
})

describe('replayView', () => {
  const steps = replaySteps(edges)

  it('affiche cumulativement les étapes et met en avant l’étape courante', () => {
    const one = replayView(1, nodes, edges, steps)
    expect([...one.visibleEdges].sort()).toEqual(['e1', 'e1b'])
    expect([...one.visibleNodes].sort()).toEqual(['client', 'commande', 'vendeur'])
    expect([...one.currentEdges].sort()).toEqual(['e1', 'e1b'])

    const two = replayView(2, nodes, edges, steps)
    expect([...two.visibleEdges].sort()).toEqual(['e1', 'e1b', 'e2'])
    expect([...two.currentEdges]).toEqual(['e2'])
    expect([...two.currentNodes].sort()).toEqual(['mail', 'vendeur'])
  })

  it('ne montre jamais un élément relié à rien', () => {
    const last = replayView(3, nodes, edges, steps)
    expect(last.visibleNodes.has('seul')).toBe(false)
    expect(last.visibleEdges.size).toBe(edges.length)
  })
})

describe('replay — groupes et annotations', () => {
  // Client(0,0) ─1→ Commande(100,0) ─→ Vendeur(200,0) ; Vendeur ─2→ Stock(600,0)
  const story = [
    node('client', 'person', 0, 0),
    node('commande', 'document', 100, 0),
    node('vendeur', 'person', 200, 0),
    node('stock', 'database', 600, 0),
  ]
  const links = [
    edge('e1', 'client', 'commande', 1),
    edge('e1b', 'commande', 'vendeur', null),
    edge('e2', 'vendeur', 'stock', 2),
  ]
  const frame = (id: string, x: number, width: number) =>
    createGroupNode(id, { x, y: -50, width, height: 100 }, id)

  it('un groupe apparaît quand tous ses membres et activités internes sont apparus', () => {
    const front = frame('front', -50, 200) // client + commande : étape 1
    const all = frame('all', -50, 700) // tout : étape 2
    const empty = frame('empty', 1000, 100) // aucun membre : dernière étape
    const nodes = [...story, front, all, empty]
    const steps = replaySteps(links)
    const one = replayView(1, nodes, links, steps)
    expect(one.visibleNodes.has('front')).toBe(true)
    expect(one.visibleNodes.has('all')).toBe(false)
    expect(one.visibleNodes.has('empty')).toBe(false)
    const two = replayView(2, nodes, links, steps)
    expect(two.visibleNodes.has('all')).toBe(true)
    expect(two.visibleNodes.has('empty')).toBe(true)
  })

  it('une annotation reliée apparaît avec son élément, une libre est toujours là', () => {
    const linked = createAnnotationNode('linked', { x: 600, y: 100 }, 'Stock bas ?')
    const free = createAnnotationNode('free', { x: 0, y: 300 }, 'Hypothèse')
    const nodes = [...story, linked, free]
    const edges = [...links, createAssociationEdge('as', 'linked', 'stock')]
    const steps = replaySteps(edges)
    const one = replayView(1, nodes, edges, steps)
    expect(one.visibleNodes.has('free')).toBe(true)
    expect(one.visibleNodes.has('linked')).toBe(false)
    expect(one.visibleEdges.has('as')).toBe(false)
    const two = replayView(2, nodes, edges, steps)
    expect(two.visibleNodes.has('linked')).toBe(true)
    expect(two.visibleEdges.has('as')).toBe(true)
  })

  it('les associations ne créent pas d’étape', () => {
    expect(replaySteps([...links, createAssociationEdge('as', 'n', 'stock')]).count).toBe(2)
  })
})
