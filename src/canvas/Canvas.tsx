import { Paper, Text, useComputedColorScheme } from '@mantine/core'
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Panel,
  ReactFlow,
  useReactFlow,
  type EdgeTypes,
  type IsValidConnection,
  type NodeMouseHandler,
  type OnConnectEnd,
  type NodeTypes,
} from '@xyflow/react'
import { useEffect, useMemo, type DragEvent } from 'react'
import { ReplayBar } from '../app/ReplayBar'
import { useReplay } from '../app/useReplay'
import { canConnect } from '../model/activities'
import { GROUP_DEFAULT_SIZE } from '../model/factories'
import { GRID_SIZE, snapPoint } from '../model/geometry'
import { ICON_DRAG_MIME, isToolKey, parseIconDragData } from '../model/icons'
import type { DiagramEdge, DiagramNode } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { usePreferencesStore } from '../store/preferencesStore'
import { useStoryStore } from '../store/storyStore'
import { ActivityEdge } from './ActivityEdge'
import { AnnotationNode } from './AnnotationNode'
import { AssociationEdge } from './AssociationEdge'
import { useReadOnly } from '../app/readOnly'
import { SharedBanner } from '../app/SharedBanner'
import { StoryCharacteristics } from '../app/StoryCharacteristics'
import { DropPicker } from './DropPicker'
import { ElementNode } from './ElementNode'
import { FrameDrawer } from './FrameDrawer'
import { GroupNode } from './GroupNode'
import { SelectionToolbar } from './SelectionToolbar'
import { useTranslation } from 'react-i18next'

const nodeTypes: NodeTypes = { element: ElementNode, frame: GroupNode, annotation: AnnotationNode }

// Mise en avant de l'étape courante du replay (classes posées sur le wrapper React Flow).
const CURRENT_NODE_CLASS = '[&_svg]:text-blue-600 dark:[&_svg]:text-blue-400'
// `[&_path]` : Tailwind lit « _ » comme une espace, d'où la cible `path` plutôt que la classe
// `.react-flow__edge-path` (la zone cliquable transparente est aussi un `path`, sans effet visible).
const CURRENT_EDGE_CLASS = '[&_path]:stroke-blue-500 [&_path]:stroke-[2.5px]'
const edgeTypes: EdgeTypes = { activity: ActivityEdge, association: AssociationEdge }

export const MIN_ZOOM = 0.2
export const MAX_ZOOM = 4

export function Canvas() {
  const { t } = useTranslation()
  const nodes = useDiagramStore((state) => state.nodes)
  const edges = useDiagramStore((state) => state.edges)
  const onNodesChange = useDiagramStore((state) => state.onNodesChange)
  const onEdgesChange = useDiagramStore((state) => state.onEdgesChange)
  const addElement = useDiagramStore((state) => state.addElement)
  const addGroup = useDiagramStore((state) => state.addGroup)
  const addAnnotation = useDiagramStore((state) => state.addAnnotation)
  const connect = useDiagramStore((state) => state.connect)
  const beforeDelete = useDiagramStore((state) => state.beforeDelete)
  const beginDrag = useDiagramStore((state) => state.beginDrag)
  const endDrag = useDiagramStore((state) => state.endDrag)
  const connectingFrom = useDiagramStore((state) => state.connectingFrom)
  const drawingFrame = useDiagramStore((state) => state.drawingFrame)
  const cancelConnecting = useDiagramStore((state) => state.cancelConnecting)
  const setEditingEdge = useDiagramStore((state) => state.setEditingEdge)
  const colorScheme = useComputedColorScheme('light')
  const { screenToFlowPosition, getNode, fitView, setViewport } = useReactFlow<
    DiagramNode,
    DiagramEdge
  >()
  const loadToken = useStoryStore((state) => state.loadToken)
  const snapToGrid = usePreferencesStore((state) => state.snapToGrid)
  const setPendingDrop = useDiagramStore((state) => state.setPendingDrop)
  /** Position de création : accrochée à la grille quand elle est active. */
  const snap = (point: { x: number; y: number }) => (snapToGrid ? snapPoint(point) : point)

  // À chaque ouverture de story, la vue est recadrée (le zoom n'est pas sauvegardé).
  // fitView est mis en file par React Flow jusqu'à ce que les nouveaux nœuds soient mesurés.
  useEffect(() => {
    if (loadToken === 0) return
    if (useDiagramStore.getState().nodes.length > 0) {
      void fitView({ padding: '15%', maxZoom: 1 })
    } else {
      void setViewport({ x: 0, y: 0, zoom: 1 })
    }
  }, [loadToken, fitView, setViewport])

  const isValidConnection: IsValidConnection<DiagramEdge> = ({ source, target }) =>
    canConnect(getNode(source), getNode(target))

  // Relâcher une connexion n'importe où sur un élément (pas seulement sur une poignée) le relie, comme egon.
  // Relâchée dans le vide depuis un élément : on propose de créer l'élément relié à cet endroit.
  const onConnectEnd: OnConnectEnd = (event, state) => {
    if (state.isValid || !('fromNode' in state) || !state.fromNode) return
    const point = 'changedTouches' in event ? event.changedTouches[0] : event
    const under = document.elementFromPoint(point.clientX, point.clientY)
    const target = under?.closest('.react-flow__node')?.getAttribute('data-id')
    if (target) {
      connect(state.fromNode.id, target)
      return
    }
    if (!under?.closest('.react-flow__pane') || state.fromNode.type !== 'element') return
    const screen = { x: point.clientX, y: point.clientY }
    setPendingDrop({ sourceId: state.fromNode.id, position: screenToFlowPosition(screen), screen })
  }

  const onNodeClick: NodeMouseHandler<DiagramNode> = (_, node) => {
    if (!connectingFrom) return
    if (node.id !== connectingFrom) connect(connectingFrom, node.id)
    cancelConnecting()
  }

  // Replay : on dérive ce qui est affiché, sans jamais modifier le diagramme lui-même.
  const replay = useReplay()
  const shownNodes = useMemo(() => {
    const view = replay.view
    if (!view) return nodes
    return nodes.map((node) => ({
      ...node,
      selected: false,
      hidden: !view.visibleNodes.has(node.id),
      className: view.currentNodes.has(node.id) ? CURRENT_NODE_CLASS : undefined,
    }))
  }, [nodes, replay.view])
  const shownEdges = useMemo(() => {
    const view = replay.view
    if (!view) return edges
    return edges.map((edge) => ({
      ...edge,
      selected: false,
      hidden: !view.visibleEdges.has(edge.id),
      className: view.currentEdges.has(edge.id) ? CURRENT_EDGE_CLASS : undefined,
    }))
  }, [edges, replay.view])
  const editable = !useReadOnly()

  const onDragOver = (event: DragEvent) => {
    if (!editable || !event.dataTransfer.types.includes(ICON_DRAG_MIME)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const onDrop = (event: DragEvent) => {
    const key = event.dataTransfer.getData(ICON_DRAG_MIME)
    const element = parseIconDragData(key)
    if (!editable || !(element || isToolKey(key))) return
    event.preventDefault()
    const point = snap(screenToFlowPosition({ x: event.clientX, y: event.clientY }))
    if (key === 'tool:group') {
      const { width, height } = GROUP_DEFAULT_SIZE
      addGroup({ x: point.x - width / 2, y: point.y - height / 2, width, height })
    } else if (key === 'tool:annotation') {
      addAnnotation(point)
    } else if (element) {
      addElement(element.kind, element.icon, point)
    }
  }

  return (
    <div
      className={`h-full w-full ${connectingFrom ? 'cursor-crosshair' : ''}`}
      data-testid="canvas"
    >
      <ReactFlow
        nodes={shownNodes}
        edges={shownEdges}
        nodesDraggable={editable}
        nodesConnectable={editable}
        elementsSelectable={editable}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={({ source, target }) => connect(source, target)}
        onConnectEnd={onConnectEnd}
        isValidConnection={isValidConnection}
        connectionMode={ConnectionMode.Loose}
        onBeforeDelete={beforeDelete}
        onNodeClick={onNodeClick}
        onPaneClick={cancelConnecting}
        onEdgeDoubleClick={(_, edge) => editable && setEditingEdge(edge.id)}
        onNodeDragStart={(_, __, dragged) => beginDrag(dragged)}
        onNodeDragStop={endDrag}
        onDragOver={onDragOver}
        onDrop={onDrop}
        nodeOrigin={[0.5, 0.5]}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        zoomOnDoubleClick={false}
        deleteKeyCode={editable ? ['Delete', 'Backspace'] : null}
        forceColorMode={colorScheme}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={snapToGrid ? GRID_SIZE : 20}
          size={snapToGrid ? 1.5 : 1}
        />
        <SharedBanner />
        <StoryCharacteristics />
        {replay.active && (
          <Panel position="bottom-center" className="flex flex-col items-center gap-2">
            {/* Début, étape ou fin du récit : la phrase, bien lisible, au-dessus de la barre. */}
            {replay.sentence && (
              <Paper
                shadow="md"
                withBorder
                role="status"
                className="max-w-xl px-5 py-3 text-center"
              >
                {replay.phase !== 'story' && (
                  <Text size="xs" c="dimmed" className="font-semibold uppercase">
                    {replay.phase === 'start' ? t('replay.start') : t('replay.end')}
                  </Text>
                )}
                <Text size="lg">{replay.sentence}</Text>
              </Paper>
            )}
            <ReplayBar replay={replay} />
          </Panel>
        )}
        {editable && <SelectionToolbar />}
        {editable && drawingFrame && <FrameDrawer />}
        {editable && <DropPicker snap={snap} />}
        {drawingFrame && (
          <Panel position="top-center">
            <Paper shadow="sm" withBorder className="px-3 py-1">
              <Text size="sm">{t('canvas.drawFrame')}</Text>
            </Paper>
          </Panel>
        )}
        {connectingFrom && (
          <Panel position="top-center">
            <Paper shadow="sm" withBorder className="px-3 py-1">
              <Text size="sm">{t('canvas.pickTarget')}</Text>
            </Paper>
          </Panel>
        )}
      </ReactFlow>
    </div>
  )
}
