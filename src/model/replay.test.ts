import { describe, expect, it } from 'vitest'
import { createActivityEdge, createElementNode } from './factories'
import { replaySteps, replayView } from './replay'
import type { IconKey } from './types'

const node = (id: string, icon: IconKey) =>
  createElementNode(id, { x: 0, y: 0 }, { icon, label: id })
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
