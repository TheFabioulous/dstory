import { EdgeChangeset, NodeChangeset } from '@xyflow/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DiagramEdge, DiagramNode } from '../model/types'
import { useDiagramStore } from './diagramStore'

const store = () => useDiagramStore.getState()
const changes = (...items: ConstructorParameters<typeof NodeChangeset<DiagramNode>>[0] & object) =>
  new NodeChangeset<DiagramNode>(items)

describe('diagramStore', () => {
  beforeEach(() => store().reset())

  it('ajoute un élément avec le libellé par défaut, annulable', () => {
    const id = store().addElement('person', { x: 10, y: 20 })
    expect(store().nodes).toEqual([
      expect.objectContaining({
        id,
        type: 'element',
        position: { x: 10, y: 20 },
        data: { icon: 'person', label: 'Personne' },
      }),
    ])
    store().undo()
    expect(store().nodes).toEqual([])
    store().redo()
    expect(store().nodes).toHaveLength(1)
  })

  it('renomme un élément, annulable', () => {
    const id = store().addElement('mail', { x: 0, y: 0 })
    store().renameElement(id, 'Facture')
    expect(store().nodes[0].data.label).toBe('Facture')
    store().undo()
    expect(store().nodes[0].data.label).toBe('Email')
  })

  it('ignore un renommage identique', () => {
    const id = store().addElement('mail', { x: 0, y: 0 })
    store().renameElement(id, 'Email')
    expect(store().history.past).toHaveLength(1)
  })

  it('un drag ne crée qu’une seule entrée d’historique', () => {
    const id = store().addElement('person', { x: 0, y: 0 })
    store().beginDrag()
    for (const x of [5, 10, 15]) {
      store().onNodesChange(
        changes({ id, type: 'position', position: { x, y: 0 }, dragging: true }),
      )
    }
    store().endDrag()
    expect(store().nodes[0].position).toEqual({ x: 15, y: 0 })
    expect(store().history.past).toHaveLength(2)
    store().undo()
    expect(store().nodes[0].position).toEqual({ x: 0, y: 0 })
  })

  it('un drag sans déplacement ne crée pas d’entrée', () => {
    store().addElement('person', { x: 0, y: 0 })
    store().beginDrag()
    store().endDrag()
    expect(store().history.past).toHaveLength(1)
  })

  it('la sélection ne crée pas d’entrée et n’est pas restaurée par undo', () => {
    const id = store().addElement('person', { x: 0, y: 0 })
    store().onNodesChange(changes({ id, type: 'select', selected: true }))
    expect(store().nodes[0].selected).toBe(true)
    expect(store().history.past).toHaveLength(1)
  })

  it('supprime un élément, annulable', async () => {
    const id = store().addElement('person', { x: 0, y: 0 })
    await store().beforeDelete()
    store().onNodesChange(changes({ id, type: 'remove' }))
    expect(store().nodes).toEqual([])
    store().undo()
    expect(store().nodes.map((node) => node.id)).toEqual([id])
  })
})

describe('activités', () => {
  beforeEach(() => store().reset())

  const setup = () => {
    const actor = store().addElement('person', { x: 0, y: 0 })
    const doc = store().addElement('document', { x: 200, y: 0 })
    const group = store().addElement('group', { x: 400, y: 0 })
    return { actor, doc, group }
  }

  it('numérote les activités partant d’un acteur et ouvre l’édition', () => {
    const { actor, doc, group } = setup()
    const first = store().connect(actor, doc)!
    expect(store().editingEdgeId).toBe(first)
    const second = store().connect(doc, group)!
    const third = store().connect(group, doc)!
    const numbers = Object.fromEntries(store().edges.map((e) => [e.id, e.data?.number]))
    expect(numbers).toEqual({ [first]: 1, [second]: null, [third]: 2 })
  })

  it('ignore une connexion invalide (acteur → acteur, objet → objet, boucle)', () => {
    const { actor, doc, group } = setup()
    const mail = store().addElement('mail', { x: 0, y: 200 })
    expect(store().connect(actor, group)).toBeNull()
    expect(store().connect(doc, mail)).toBeNull()
    expect(store().connect(doc, doc)).toBeNull()
    expect(store().edges).toEqual([])
  })

  it('met à jour une activité, annulable', () => {
    const { actor, doc } = setup()
    const id = store().connect(actor, doc)!
    store().updateActivity(id, { label: 'envoie', number: 3 })
    expect(store().edges[0].data).toEqual({ label: 'envoie', number: 3 })
    store().undo()
    expect(store().edges[0].data).toEqual({ label: '', number: 1 })
  })

  it('supprimer un élément relié = une seule entrée d’historique', async () => {
    const { actor, doc } = setup()
    const edgeId = store().connect(actor, doc)!
    const before = store().history.past.length
    await store().beforeDelete()
    store().onNodesChange(changes({ id: doc, type: 'remove' }))
    store().onEdgesChange(new EdgeChangeset<DiagramEdge>([{ id: edgeId, type: 'remove' }]))
    expect(store().history.past).toHaveLength(before + 1)
    expect(store().edges).toEqual([])
    store().undo()
    expect(store().nodes.map((n) => n.id)).toContain(doc)
    expect(store().edges.map((e) => e.id)).toEqual([edgeId])
  })

  it('le mode connecter se lance, s’annule et est réinitialisé par undo', () => {
    const { actor } = setup()
    store().startConnecting(actor)
    expect(store().connectingFrom).toBe(actor)
    store().cancelConnecting()
    expect(store().connectingFrom).toBeNull()
    store().startConnecting(actor)
    store().undo()
    expect(store().connectingFrom).toBeNull()
  })

  it('un drag de courbure = une seule entrée d’historique, annulable', () => {
    const { actor, doc } = setup()
    const id = store().connect(actor, doc)!
    const before = store().history.past.length
    store().beginDrag()
    for (const offset of [-10, -20, -30]) store().setBend(id, { along: 0.5, offset })
    store().endDrag()
    expect(store().history.past).toHaveLength(before + 1)
    expect(store().edges[0].data?.bend).toEqual({ along: 0.5, offset: -30 })
    store().undo()
    expect(store().edges[0].data?.bend).toBeUndefined()
    store().redo()
    expect(store().edges[0].data?.bend).toEqual({ along: 0.5, offset: -30 })
  })

  it('un drag sans changement ne crée pas d’entrée', () => {
    const { actor, doc } = setup()
    store().connect(actor, doc)
    const before = store().history.past.length
    store().beginDrag()
    store().endDrag()
    expect(store().history.past).toHaveLength(before)
  })

  it('remet la courbure automatique (annulable) et conserve la courbure en éditant le verbe', () => {
    const { actor, doc } = setup()
    const id = store().connect(actor, doc)!
    store().setBend(id, { along: 0.4, offset: 25 })
    store().updateActivity(id, { label: 'envoie', number: 1 })
    expect(store().edges[0].data).toEqual({
      label: 'envoie',
      number: 1,
      bend: { along: 0.4, offset: 25 },
    })
    store().resetBend(id)
    expect(store().edges[0].data?.bend).toBeUndefined()
    store().undo()
    expect(store().edges[0].data?.bend).toEqual({ along: 0.4, offset: 25 })
  })
})
