import type { OnEdgesChange, OnNodesChange, XYPosition } from '@xyflow/react'
import { create } from 'zustand'
import { linkKind, numberFor } from '../model/activities'
import {
  createActivityEdge,
  createAnnotationNode,
  createAssociationEdge,
  createElementNode,
  createGroupNode,
  type Rect,
} from '../model/factories'
import { frameAround, groupMembers, nodeRect } from '../model/geometry'
import { ICONS } from '../model/icons'
import { DEFAULT_ICON_SET, sameIconSet, type IconSet } from '../model/iconSet'
import {
  isActivity,
  isAnnotation,
  isElement,
  isGroup,
  type ActivityData,
  type Bend,
  type DiagramEdge,
  type DiagramNode,
  type ElementKind,
  type IconKey,
} from '../model/types'
import { emptyHistory, record, redo, undo, type History } from './history'

export type Snapshot = { nodes: DiagramNode[]; edges: DiagramEdge[] }

type DiagramState = {
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  /** Icônes de la palette de cette story (hors historique : c'est une configuration). */
  iconSet: IconSet
  history: History<Snapshot>
  /** État au début du drag en cours, commité au relâchement. */
  dragSnapshot: Snapshot | null
  /** Groupes saisis au début du drag → leurs membres, déplacés avec eux. */
  dragGroups: Map<string, Set<string>> | null
  /** Activité dont le libellé est en cours d'édition. */
  editingEdgeId: string | null
  /** Source du mode « connecter » (barre contextuelle). */
  connectingFrom: string | null
  /** Mode « tracer un cadre » (outil Cadre de groupe de la palette). */
  drawingFrame: boolean

  onNodesChange: OnNodesChange<DiagramNode>
  onEdgesChange: OnEdgesChange<DiagramEdge>
  addElement: (kind: ElementKind, icon: IconKey, position: XYPosition) => string
  addGroup: (rect: Rect) => string
  /** Cadre ajusté autour des nœuds donnés, sélectionné à sa création ; `null` sans nœud. */
  addGroupAround: (ids: string[]) => string | null
  addAnnotation: (position: XYPosition) => string
  /** Libellé d'un élément ou d'un groupe, texte d'une annotation. */
  setNodeText: (id: string, value: string) => void
  /** Change l'icône d'un élément (son type acteur / objet ne change pas), annulable. */
  setElementIcon: (id: string, icon: IconKey) => void
  setIconSet: (iconSet: IconSet) => void
  connect: (sourceId: string, targetId: string) => string | null
  /** Met à jour le verbe et le numéro (la courbure est conservée). */
  updateActivity: (id: string, data: Pick<ActivityData, 'label' | 'number'>) => void
  /** Courbure pendant un drag : sans historique (le commit se fait dans `endDrag`). */
  setBend: (id: string, bend: Bend) => void
  /** Retour au tracé automatique, annulable. */
  resetBend: (id: string) => void
  /** À brancher sur `onBeforeDelete` : une seule entrée d'historique pour nœuds + edges supprimés. */
  beforeDelete: () => Promise<boolean>
  /** Désélectionne tout (sans historique), ex. avant un export en image. */
  clearSelection: () => void
  startConnecting: (id: string) => void
  cancelConnecting: () => void
  startDrawingFrame: () => void
  cancelDrawingFrame: () => void
  setEditingEdge: (id: string | null) => void
  /** Début d'un drag ou d'un redimensionnement ; `dragged` : nœuds saisis (les groupes emmènent leurs membres). */
  beginDrag: (dragged?: DiagramNode[]) => void
  endDrag: () => void
  /** Remplace tout le contenu (ouverture d'une story) ; l'historique repart de zéro. */
  load: (content: Snapshot & { iconSet: IconSet }) => void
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

const bendOf = (edge: DiagramEdge) => (isActivity(edge) ? edge.data?.bend : undefined)

/** Vrai si un drag n'a rien changé (positions et tailles des nœuds, courbures des activités). */
const sameLayout = (before: Snapshot, after: Snapshot) =>
  before.nodes.length === after.nodes.length &&
  before.nodes.every((node, i) => {
    const other = after.nodes[i]
    return (
      node.position.x === other.position.x &&
      node.position.y === other.position.y &&
      node.width === other.width &&
      node.height === other.height
    )
  }) &&
  before.edges.length === after.edges.length &&
  before.edges.every((edge, i) => sameBend(bendOf(edge), bendOf(after.edges[i])))

const initialState = () => ({
  nodes: [] as DiagramNode[],
  edges: [] as DiagramEdge[],
  iconSet: DEFAULT_ICON_SET,
  history: emptyHistory<Snapshot>(),
  dragSnapshot: null,
  dragGroups: null,
  editingEdgeId: null,
  connectingFrom: null,
  drawingFrame: false,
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

    onNodesChange: (changes) => {
      const { nodes, dragGroups } = get()
      let next = changes.applyTo(nodes)
      if (dragGroups) {
        // Un groupe déplacé emmène ses membres (sauf ceux déjà déplacés par la sélection).
        const moved = new Set(changes.getByType('position').map((change) => change.id))
        for (const [groupId, members] of dragGroups) {
          const before = nodes.find((node) => node.id === groupId)
          const after = next.find((node) => node.id === groupId)
          if (!before || !after) continue
          const dx = after.position.x - before.position.x
          const dy = after.position.y - before.position.y
          if (dx === 0 && dy === 0) continue
          next = next.map((node) =>
            members.has(node.id) && !moved.has(node.id)
              ? { ...node, position: { x: node.position.x + dx, y: node.position.y + dy } }
              : node,
          )
        }
      }
      set({ nodes: next })
    },

    onEdgesChange: (changes) => set({ edges: changes.applyTo(get().edges) }),

    addElement: (kind, icon, position) => {
      const id = crypto.randomUUID()
      const node = createElementNode(id, position, {
        kind,
        icon,
        label: ICONS[icon].label,
      })
      commit({ nodes: [...get().nodes, node] })
      return id
    },

    addGroup: (rect) => {
      const id = crypto.randomUUID()
      commit({ nodes: [...get().nodes, createGroupNode(id, rect, 'Groupe')] })
      return id
    },

    addGroupAround: (ids) => {
      const { nodes } = get()
      const wanted = new Set(ids)
      const rect = frameAround(nodes.filter((node) => wanted.has(node.id)).map(nodeRect))
      if (!rect) return null
      const id = crypto.randomUUID()
      const group = { ...createGroupNode(id, rect, 'Groupe'), selected: true }
      commit({ nodes: [group, ...nodes.map((node) => ({ ...node, selected: false }))] })
      return id
    },

    addAnnotation: (position) => {
      const id = crypto.randomUUID()
      commit({ nodes: [...get().nodes, createAnnotationNode(id, position, 'Note')] })
      return id
    },

    setNodeText: (id, value) => {
      const { nodes } = get()
      const target = nodes.find((node) => node.id === id)
      if (!target) return
      const current = isAnnotation(target) ? target.data.text : target.data.label
      if (current === value) return
      commit({
        nodes: nodes.map((node) => {
          if (node.id !== id) return node
          return isAnnotation(node)
            ? { ...node, data: { text: value } }
            : ({ ...node, data: { ...node.data, label: value } } as DiagramNode)
        }),
      })
    },

    setElementIcon: (id, icon) => {
      const { nodes } = get()
      const target = nodes.find((node) => node.id === id)
      if (!isElement(target) || target.data.icon === icon) return
      // Un libellé resté celui par défaut suit l'icône ; un libellé saisi est conservé.
      const label =
        target.data.label === ICONS[target.data.icon].label ? ICONS[icon].label : target.data.label
      commit({
        nodes: nodes.map((node) =>
          node.id === id && isElement(node)
            ? { ...node, data: { ...node.data, icon, label } }
            : node,
        ),
      })
    },

    setIconSet: (iconSet) => {
      if (!sameIconSet(iconSet, get().iconSet)) set({ iconSet })
    },

    connect: (sourceId, targetId) => {
      const { nodes, edges } = get()
      const source = nodes.find((node) => node.id === sourceId)
      const target = nodes.find((node) => node.id === targetId)
      const kind = linkKind(source, target)
      if (!source || !kind) return null
      const id = crypto.randomUUID()
      if (kind === 'association') {
        commit({ edges: [...edges, createAssociationEdge(id, sourceId, targetId)] })
        return id
      }
      if (!isElement(source)) return null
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
      if (!isActivity(target)) return
      if (target.data?.label === data.label && target.data?.number === data.number) return
      commit({
        edges: edges.map((edge) =>
          edge.id === id && isActivity(edge) ? { ...edge, data: { ...edge.data!, ...data } } : edge,
        ),
      })
    },

    setBend: (id, bend) =>
      set({
        edges: get().edges.map((edge) =>
          edge.id === id && isActivity(edge) ? { ...edge, data: { ...edge.data!, bend } } : edge,
        ),
      }),

    resetBend: (id) => {
      const { edges } = get()
      const target = edges.find((edge) => edge.id === id)
      if (!isActivity(target) || !target.data?.bend) return
      commit({
        edges: edges.map((edge) => {
          if (edge.id !== id || !isActivity(edge) || !edge.data) return edge
          const { bend: _removed, ...data } = edge.data
          return { ...edge, data }
        }),
      })
    },

    beforeDelete: async () => {
      commit({ editingEdgeId: null })
      return true
    },

    clearSelection: () =>
      set({
        nodes: get().nodes.map((node) => (node.selected ? { ...node, selected: false } : node)),
        edges: get().edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
      }),

    startConnecting: (id) => set({ connectingFrom: id, drawingFrame: false }),
    cancelConnecting: () => set({ connectingFrom: null }),
    startDrawingFrame: () => set({ drawingFrame: true, connectingFrom: null }),
    cancelDrawingFrame: () => set({ drawingFrame: false }),
    setEditingEdge: (id) => set({ editingEdgeId: id }),

    beginDrag: (dragged = []) => {
      const { nodes } = get()
      const groups = new Map<string, Set<string>>()
      for (const node of dragged) {
        if (isGroup(node)) groups.set(node.id, groupMembers(node, nodes))
      }
      set({ dragSnapshot: snapshot(get()), dragGroups: groups.size ? groups : null })
    },

    endDrag: () => {
      const { dragSnapshot, nodes, edges, history } = get()
      if (!dragSnapshot) return
      set({
        dragSnapshot: null,
        dragGroups: null,
        history: sameLayout(dragSnapshot, { nodes, edges })
          ? history
          : record(history, dragSnapshot),
      })
    },

    undo: () => restore(undo(get().history, snapshot(get()))),
    redo: () => restore(redo(get().history, snapshot(get()))),

    load: ({ nodes, edges, iconSet }) => set({ ...initialState(), nodes, edges, iconSet }),

    reset: () => set(initialState()),
  }
})
