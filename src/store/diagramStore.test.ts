import { EdgeChangeset, NodeChangeset } from '@xyflow/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { DiagramEdge, DiagramElement, DiagramNode } from '../model/types'
import { parseFragment } from '../persistence/fragment'
import { usePreferencesStore } from './preferencesStore'
import { useDiagramStore } from './diagramStore'

const store = () => useDiagramStore.getState()
const changes = (...items: ConstructorParameters<typeof NodeChangeset<DiagramNode>>[0] & object) =>
  new NodeChangeset<DiagramNode>(items)

describe('diagramStore', () => {
  beforeEach(() => store().reset())

  it('ajoute un élément avec le libellé par défaut, annulable', () => {
    const id = store().addElement('actor', 'person', { x: 10, y: 20 })
    expect(store().nodes).toEqual([
      expect.objectContaining({
        id,
        type: 'element',
        position: { x: 10, y: 20 },
        data: { kind: 'actor', icon: 'person', label: 'Personne' },
      }),
    ])
    store().undo()
    expect(store().nodes).toEqual([])
    store().redo()
    expect(store().nodes).toHaveLength(1)
  })

  it('renomme un élément, annulable', () => {
    const id = store().addElement('workObject', 'mail', { x: 0, y: 0 })
    store().setNodeText(id, 'Facture')
    expect((store().nodes[0] as DiagramElement).data.label).toBe('Facture')
    store().undo()
    expect((store().nodes[0] as DiagramElement).data.label).toBe('Email')
  })

  it('ignore un renommage identique', () => {
    const id = store().addElement('workObject', 'mail', { x: 0, y: 0 })
    store().setNodeText(id, 'Email')
    expect(store().history.past).toHaveLength(1)
  })

  it('un drag ne crée qu’une seule entrée d’historique', () => {
    const id = store().addElement('actor', 'person', { x: 0, y: 0 })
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
    store().addElement('actor', 'person', { x: 0, y: 0 })
    store().beginDrag()
    store().endDrag()
    expect(store().history.past).toHaveLength(1)
  })

  it('la sélection ne crée pas d’entrée et n’est pas restaurée par undo', () => {
    const id = store().addElement('actor', 'person', { x: 0, y: 0 })
    store().onNodesChange(changes({ id, type: 'select', selected: true }))
    expect(store().nodes[0].selected).toBe(true)
    expect(store().history.past).toHaveLength(1)
  })

  it('supprime un élément, annulable', async () => {
    const id = store().addElement('actor', 'person', { x: 0, y: 0 })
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
    const actor = store().addElement('actor', 'person', { x: 0, y: 0 })
    const doc = store().addElement('workObject', 'document', { x: 200, y: 0 })
    const group = store().addElement('actor', 'group', { x: 400, y: 0 })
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
    const mail = store().addElement('workObject', 'mail', { x: 0, y: 200 })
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

  describe('groupes et annotations', () => {
    const position = (id: string) => store().nodes.find((node) => node.id === id)!.position
    // Les éléments ne sont pas mesurés dans ce test : taille 0, centre = position.
    const setup = () => {
      const group = store().addGroup({ x: 0, y: 0, width: 300, height: 200 })
      const inside = store().addElement('actor', 'person', { x: 100, y: 100 })
      const outside = store().addElement('workObject', 'document', { x: 500, y: 100 })
      return { group, inside, outside }
    }
    const dragGroup = (group: string, steps: number[]) => {
      store().beginDrag([store().nodes.find((node) => node.id === group)!])
      for (const x of steps) {
        store().onNodesChange(
          changes({ id: group, type: 'position', position: { x, y: 0 }, dragging: true }),
        )
      }
      store().endDrag()
    }

    it('déplacer un groupe emmène son contenu, en une seule entrée d’historique', () => {
      const { group, inside, outside } = setup()
      const before = store().history.past.length
      dragGroup(group, [10, 30, 50])
      expect(position(group)).toEqual({ x: 50, y: 0 })
      expect(position(inside)).toEqual({ x: 150, y: 100 })
      expect(position(outside)).toEqual({ x: 500, y: 100 })
      expect(store().history.past).toHaveLength(before + 1)
      store().undo()
      expect(position(inside)).toEqual({ x: 100, y: 100 })
    })

    it('un redimensionnement compte pour une seule entrée', () => {
      const { group } = setup()
      const before = store().history.past.length
      store().beginDrag()
      for (const width of [320, 360]) {
        store().onNodesChange(
          changes({
            id: group,
            type: 'dimensions',
            dimensions: { width, height: 200 },
            resizing: true,
            setAttributes: true,
          }),
        )
      }
      store().endDrag()
      expect(store().nodes.find((n) => n.id === group)!.width).toBe(360)
      expect(store().history.past).toHaveLength(before + 1)
    })

    it('relie une annotation par une association (sans éditeur ni numéro)', () => {
      const { group, inside, outside } = setup()
      const note = store().addAnnotation({ x: 0, y: 300 })
      const toElement = store().connect(note, inside)!
      const toGroup = store().connect(group, note)!
      expect(store().edges.map((e) => e.type)).toEqual(['association', 'association'])
      expect([toElement, toGroup].includes(store().editingEdgeId ?? '')).toBe(false)
      expect(store().connect(group, outside)).toBeNull()
    })

    it('modifie le texte d’une annotation et le nom d’un groupe', () => {
      const { group } = setup()
      const note = store().addAnnotation({ x: 0, y: 300 })
      store().setNodeText(note, 'Ligne 1\nLigne 2')
      store().setNodeText(group, 'Back-office')
      const nodes = Object.fromEntries(store().nodes.map((n) => [n.id, n.data]))
      expect(nodes[note]).toEqual({ text: 'Ligne 1\nLigne 2' })
      expect(nodes[group]).toEqual({ label: 'Back-office' })
    })

    it('supprimer un groupe garde son contenu', async () => {
      const { group, inside } = setup()
      await store().beforeDelete()
      store().onNodesChange(changes({ id: group, type: 'remove' }))
      expect(store().nodes.map((n) => n.id)).toContain(inside)
      expect(store().nodes.map((n) => n.id)).not.toContain(group)
    })
  })
})

describe('icônes', () => {
  beforeEach(() => store().reset())

  const element = (id: string) => store().nodes.find((node) => node.id === id) as DiagramElement

  it('change l’icône d’un élément sans changer son type, annulable', () => {
    const id = store().addElement('actor', 'person', { x: 0, y: 0 })
    store().setElementIcon(id, 'book')
    expect(element(id).data).toEqual({ kind: 'actor', icon: 'book', label: 'Livre' })
    store().undo()
    expect(element(id).data.icon).toBe('person')
  })

  it('garde un libellé saisi en changeant d’icône', () => {
    const id = store().addElement('workObject', 'document', { x: 0, y: 0 })
    store().setNodeText(id, 'Bon de commande')
    store().setElementIcon(id, 'receipt')
    expect(element(id).data.label).toBe('Bon de commande')
  })

  it('charge le jeu d’icônes de la story, sans l’inscrire dans l’historique', () => {
    store().load({ nodes: [], edges: [], iconSet: { actors: ['book'], workObjects: [] } })
    expect(store().iconSet.actors).toEqual(['book'])
    store().setIconSet({ actors: ['person'], workObjects: ['euro'] })
    expect(store().history.past).toHaveLength(0)
    store().reset()
    expect(store().iconSet.actors).toEqual(['person', 'group', 'system'])
  })
})

describe('cadres de groupe', () => {
  beforeEach(() => store().reset())

  const measured = { width: 40, height: 60 }

  it('encadre des nœuds et sélectionne le nouveau cadre, annulable', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    const b = store().addElement('workObject', 'document', { x: 200, y: 100 })
    useDiagramStore.setState({
      nodes: store().nodes.map((node) => ({ ...node, measured, selected: true })),
    })
    const id = store().addGroupAround([a, b])
    const group = store().nodes.find((node) => node.id === id)
    expect(group).toMatchObject({ type: 'frame', selected: true, width: 288, height: 224 })
    expect(group?.position).toEqual({ x: -44, y: -70 })
    expect(
      store()
        .nodes.filter((node) => node.selected)
        .map((node) => node.id),
    ).toEqual([id])
    store().undo()
    expect(store().nodes.some((node) => node.id === id)).toBe(false)
  })

  it('n’encadre rien sans nœud', () => {
    expect(store().addGroupAround([])).toBeNull()
  })

  it('le mode « tracer un cadre » et le mode « connecter » s’excluent', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    store().startDrawingFrame()
    store().startConnecting(a)
    expect(store().drawingFrame).toBe(false)
    store().startDrawingFrame()
    expect(store().connectingFrom).toBeNull()
  })
})

describe('copier, coller, dupliquer', () => {
  beforeEach(() => store().reset())

  const measured = { width: 40, height: 60 }
  const setup = () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    const d = store().addElement('workObject', 'document', { x: 200, y: 0 })
    store().connect(a, d)
    useDiagramStore.setState({
      nodes: store().nodes.map((node) => ({ ...node, measured, selected: true })),
    })
    return { a, d }
  }

  it('colle en une seule étape annulable, décalé, sélectionné, numéro à la suite', () => {
    setup()
    const fragment = store().copySelection()!
    const doc = parseFragment(JSON.parse(JSON.stringify(fragment)))!
    store().pasteFragment(doc)
    expect(store().nodes).toHaveLength(4)
    const pasted = store().nodes.filter((node) => node.selected)
    expect(pasted.map((node) => node.position)).toEqual([
      { x: 32, y: 32 },
      { x: 232, y: 32 },
    ])
    expect(store().edges.map((edge) => edge.data?.number)).toEqual([1, 2])
    store().pasteFragment(doc)
    expect(store().nodes.filter((node) => node.selected)[0].position).toEqual({ x: 64, y: 64 })
    store().undo()
    store().undo()
    expect(store().nodes).toHaveLength(2)
  })

  it('duplique la sélection sur place, décalée', () => {
    setup()
    store().duplicateSelection()
    expect(store().nodes).toHaveLength(4)
    expect(store().edges).toHaveLength(2)
  })

  it('ajoute au jeu d’icônes une icône collée qui n’y est pas', () => {
    const a = store().addElement('workObject', 'book', { x: 0, y: 0 })
    useDiagramStore.setState({
      nodes: store().nodes.map((node) => ({ ...node, selected: node.id === a })),
    })
    const doc = parseFragment(store().copySelection())!
    store().load({ nodes: [], edges: [], iconSet: { actors: ['person'], workObjects: [] } })
    store().pasteFragment(doc)
    expect(store().iconSet.workObjects).toEqual(['book'])
  })

  it('supprime la sélection et les liens de ses nœuds en une étape', () => {
    const { a } = setup()
    useDiagramStore.setState({
      nodes: store().nodes.map((node) => ({ ...node, selected: node.id === a })),
    })
    store().deleteSelection()
    expect(store().nodes).toHaveLength(1)
    expect(store().edges).toHaveLength(0)
    store().undo()
    expect(store().edges).toHaveLength(1)
  })
})

describe('création reliée et déplacements', () => {
  beforeEach(() => store().reset())

  it('crée l’élément relié en une étape, verbe en édition', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    const id = store().addConnectedElement(a, 'workObject', 'mail', { x: 200, y: 0 })!
    const edge = store().edges[0]
    expect(edge).toMatchObject({ source: a, target: id, data: { number: 1 } })
    expect(store().editingEdgeId).toBe(edge.id)
    store().undo()
    expect(store().nodes).toHaveLength(1)
    expect(store().edges).toHaveLength(0)
  })

  it('refuse un élément du même type que la source', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    expect(store().addConnectedElement(a, 'actor', 'group', { x: 0, y: 0 })).toBeNull()
  })

  it('déplace des nœuds en une étape', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    store().moveNodes(new Map([[a, { dx: 10, dy: -5 }]]))
    expect(store().nodes[0].position).toEqual({ x: 10, y: -5 })
    store().undo()
    expect(store().nodes[0].position).toEqual({ x: 0, y: 0 })
  })
})

describe('grille magnétique', () => {
  beforeEach(() => store().reset())

  it('accroche à la grille la position d’un nœud glissé quand elle est active', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    const drag = (x: number, y: number) =>
      store().onNodesChange(
        changes({ id: a, type: 'position', position: { x, y }, dragging: true }),
      )
    drag(23, 9)
    expect(store().nodes[0].position).toEqual({ x: 23, y: 9 })
    usePreferencesStore.setState({ snapToGrid: true })
    drag(23, 9)
    expect(store().nodes[0].position).toEqual({ x: 16, y: 16 })
    // Le relâcher renvoie la position brute : elle reste accrochée.
    store().onNodesChange(
      changes({ id: a, type: 'position', position: { x: 41, y: 9 }, dragging: false }),
    )
    expect(store().nodes[0].position).toEqual({ x: 48, y: 16 })
    usePreferencesStore.setState({ snapToGrid: false })
  })
})

describe('couleurs', () => {
  beforeEach(() => store().reset())

  it('colore éléments et cadres en une étape, ignore les annotations, retire avec null', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    const g = store().addGroup({ x: 0, y: 0, width: 200, height: 100 })
    const n = store().addAnnotation({ x: 0, y: 0 })
    const before = store().history.past.length
    store().setNodeColor([a, g, n], 'green')
    expect(store().history.past.length).toBe(before + 1)
    const colorOf = (id: string) => {
      const node = store().nodes.find((x) => x.id === id)
      return node && 'color' in node.data ? node.data.color : undefined
    }
    expect([colorOf(a), colorOf(g), colorOf(n)]).toEqual(['green', 'green', undefined])
    store().setNodeColor([a, g], 'green')
    expect(store().history.past.length).toBe(before + 1)
    store().setNodeColor([a], null)
    expect(colorOf(a)).toBeUndefined()
    store().undo()
    expect(colorOf(a)).toBe('green')
  })
})

describe('couleurs des activités', () => {
  beforeEach(() => store().reset())

  it('colore une activité avec des éléments, en une seule étape annulable', () => {
    const a = store().addElement('actor', 'person', { x: 0, y: 0 })
    const d = store().addElement('workObject', 'document', { x: 200, y: 0 })
    const e = store().connect(a, d)!
    store().setNodeColor([a, e], 'violet')
    const activity = store().edges.find((edge) => edge.id === e)
    expect(activity?.data).toMatchObject({ color: 'violet', number: 1 })
    store().undo()
    expect(store().edges.find((edge) => edge.id === e)?.data?.color).toBeUndefined()
  })
})
