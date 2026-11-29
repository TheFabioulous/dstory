import type { OnEdgesChange, OnNodesChange, XYPosition } from '@xyflow/react'
import { create } from 'zustand'
import { canConnect, numberFor } from '../model/activities'
import { createActivityEdge, createElementNode } from '../model/factories'
import { ICONS } from '../model/icons'
import type { ActivityData, Bend, DiagramEdge, DiagramNode, IconKey } from '../model/types'
import { emptyHistory, record, redo, undo, type History } from './history'

export type Snapshot = { nodes: DiagramNode[]; edges: DiagramEdge[] }

type DiagramState = {
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  history: History<Snapshot>
  /** État au début du drag en cours, commité au relâchement. */
  dragSnapshot: Snapshot | null
  /** Activité dont le libellé est en cours d'édition. */
  editingEdgeId: string | null
  /** Source du mode « connecter » (barre contextuelle). */
  connectingFrom: string | null

  onNodesChange: OnNodesChange<DiagramNode>
  onEdgesChange: OnEdgesChange<DiagramEdge>
  addElement: (icon: IconKey, position: XYPosition) => string
  renameElement: (id: string, label: string) => void
  connect: (sourceId: string, targetId: string) => string | null
  /** Met à jour le verbe et le numéro (la courbure est conservée). */
  updateActivity: (id: string, data: Pick<ActivityData, 'label' | 'number'>) => void
  /** Courbure pendant un drag : sans historique (le commit se fait dans `endDrag`). */
  setBend: (id: string, bend: Bend) => void
  /** Retour au tracé automatique, annulable. */
  resetBend: (id: string) => void
  /** À brancher sur `onBeforeDelete` : une seule entrée d'historique pour nœuds + edges supprimés. */
  beforeDelete: () => Promise<boolean>
  startConnecting: (id: string) => void
  cancelConnecting: () => void
  setEditingEdge: (id: string | null) => void
  beginDrag: () => void
  endDrag: () => void
  /** Remplace tout le contenu (ouverture d'une story) ; l'historique repart de zéro. */
  load: (content: Snapshot) => void
  undo: () => void
  redo: () => void
  reset: () => void
}

/** Copie sans l'état d'interaction (sélection, drag), qui ne fait pas partie de l'historique. */
const snapshot = ({ nodes, edges }: Snapshot): Snapshot => ({
  nodes: nodes.map((node) => ({ ...node, selected: false, dragging: false })),
  edges: edges.map((edge) => ({ ...edge, selected: false })),
})

const sameBend = (a?: Bend, b?: Bend) => a?.along === b?.along && a?.offset === b?.offset

/** Vrai si un drag n'a rien changé (positions des nœuds et courbures des activités). */
const sameLayout = (before: Snapshot, after: Snapshot) =>
  before.nodes.length === after.nodes.length &&
  before.nodes.every(
    (node, i) =>
      node.position.x === after.nodes[i].position.x &&
      node.position.y === after.nodes[i].position.y,
  ) &&
  before.edges.length === after.edges.length &&
  before.edges.every((edge, i) => sameBend(edge.data?.bend, after.edges[i].data?.bend))

const initialState = () => ({
  nodes: [] as DiagramNode[],
  edges: [] as DiagramEdge[],
  history: emptyHistory<Snapshot>(),
  dragSnapshot: null,
  editingEdgeId: null,
  connectingFrom: null,
})

export const useDiagramStore = create<DiagramState>()((set, get) => {
  /** Enregistre l'état courant dans l'historique, puis applique `patch`. */
  const commit = (patch: Partial<DiagramState>) => {
    const { nodes, edges, history } = get()
    set({ ...patch, history: record(history, snapshot({ nodes, edges })) })
  }

  const restore = (result: { present: Snapshot; history: History<Snapshot> } | null) => {
    if (!result) return
    set({
      nodes: result.present.nodes,
      edges: result.present.edges,
      history: result.history,
      editingEdgeId: null,
      connectingFrom: null,
    })
  }

  return {
    ...initialState(),

    onNodesChange: (changes) => set({ nodes: changes.applyTo(get().nodes) }),

    onEdgesChange: (changes) => set({ edges: changes.applyTo(get().edges) }),

    addElement: (icon, position) => {
      const id = crypto.randomUUID()
      const node = createElementNode(id, position, { icon, label: ICONS[icon].label })
      commit({ nodes: [...get().nodes, node] })
      return id
    },

    renameElement: (id, label) => {
      const { nodes } = get()
      const target = nodes.find((node) => node.id === id)
      if (!target || target.data.label === label) return
      commit({
        nodes: nodes.map((node) =>
          node.id === id ? { ...node, data: { ...node.data, label } } : node,
        ),
      })
    },

    connect: (sourceId, targetId) => {
      const { nodes, edges } = get()
      const source = nodes.find((node) => node.id === sourceId)
      const target = nodes.find((node) => node.id === targetId)
      if (!source || !canConnect(source, target)) return null
      const id = crypto.randomUUID()
      const edge = createActivityEdge(id, sourceId, targetId, {
        label: '',
        number: numberFor(source, edges),
      })
      commit({ edges: [...edges, edge], editingEdgeId: id })
      return id
    },

    updateActivity: (id, data) => {
      const { edges } = get()
      const target = edges.find((edge) => edge.id === id)
      if (!target || (target.data?.label === data.label && target.data?.number === data.number))
        return
      commit({
        edges: edges.map((edge) =>
          edge.id === id ? { ...edge, data: { ...edge.data!, ...data } } : edge,
        ),
      })
    },

    setBend: (id, bend) =>
      set({
        edges: get().edges.map((edge) =>
          edge.id === id ? { ...edge, data: { ...edge.data!, bend } } : edge,
        ),
      }),

    resetBend: (id) => {
      const { edges } = get()
      if (!edges.find((edge) => edge.id === id)?.data?.bend) return
      commit({
        edges: edges.map((edge) => {
          if (edge.id !== id || !edge.data) return edge
          const { bend: _removed, ...data } = edge.data
          return { ...edge, data }
        }),
      })
    },

    beforeDelete: async () => {
      commit({ editingEdgeId: null })
      return true
    },

    startConnecting: (id) => set({ connectingFrom: id }),
    cancelConnecting: () => set({ connectingFrom: null }),
    setEditingEdge: (id) => set({ editingEdgeId: id }),

    beginDrag: () => set({ dragSnapshot: snapshot(get()) }),

    endDrag: () => {
      const { dragSnapshot, nodes, edges, history } = get()
      if (!dragSnapshot) return
      set({
        dragSnapshot: null,
        history: sameLayout(dragSnapshot, { nodes, edges })
          ? history
          : record(history, dragSnapshot),
      })
    },

    undo: () => restore(undo(get().history, snapshot(get()))),
    redo: () => restore(redo(get().history, snapshot(get()))),

    load: ({ nodes, edges }) => set({ ...initialState(), nodes, edges }),

    reset: () => set(initialState()),
  }
})
