import { Paper, Text, useComputedColorScheme } from '@mantine/core'
import {
  Background,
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
import { useEffect, type DragEvent } from 'react'
import { canConnect } from '../model/activities'
import { ICON_DRAG_MIME, isIconKey } from '../model/icons'
import type { DiagramEdge, DiagramNode } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useStoryStore } from '../store/storyStore'
import { ActivityEdge } from './ActivityEdge'
import { ElementNode } from './ElementNode'

const nodeTypes: NodeTypes = { element: ElementNode }
const edgeTypes: EdgeTypes = { activity: ActivityEdge }

export const MIN_ZOOM = 0.2
export const MAX_ZOOM = 4

export function Canvas() {
  const nodes = useDiagramStore((state) => state.nodes)
  const edges = useDiagramStore((state) => state.edges)
  const onNodesChange = useDiagramStore((state) => state.onNodesChange)
  const onEdgesChange = useDiagramStore((state) => state.onEdgesChange)
  const addElement = useDiagramStore((state) => state.addElement)
  const connect = useDiagramStore((state) => state.connect)
  const beforeDelete = useDiagramStore((state) => state.beforeDelete)
  const beginDrag = useDiagramStore((state) => state.beginDrag)
  const endDrag = useDiagramStore((state) => state.endDrag)
  const connectingFrom = useDiagramStore((state) => state.connectingFrom)
  const cancelConnecting = useDiagramStore((state) => state.cancelConnecting)
  const setEditingEdge = useDiagramStore((state) => state.setEditingEdge)
  const colorScheme = useComputedColorScheme('light')
  const { screenToFlowPosition, getNode, fitView, setViewport } = useReactFlow<
    DiagramNode,
    DiagramEdge
  >()
  const loadToken = useStoryStore((state) => state.loadToken)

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
  const onConnectEnd: OnConnectEnd = (event, state) => {
    if (state.isValid || !('fromNode' in state) || !state.fromNode) return
    const point = 'changedTouches' in event ? event.changedTouches[0] : event
    const target = document
      .elementFromPoint(point.clientX, point.clientY)
      ?.closest('.react-flow__node')
      ?.getAttribute('data-id')
    if (target) connect(state.fromNode.id, target)
  }

  const onNodeClick: NodeMouseHandler<DiagramNode> = (_, node) => {
    if (!connectingFrom) return
    if (node.id !== connectingFrom) connect(connectingFrom, node.id)
    cancelConnecting()
  }

  const onDragOver = (event: DragEvent) => {
    if (!event.dataTransfer.types.includes(ICON_DRAG_MIME)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  const onDrop = (event: DragEvent) => {
    const icon = event.dataTransfer.getData(ICON_DRAG_MIME)
    if (!isIconKey(icon)) return
    event.preventDefault()
    addElement(icon, screenToFlowPosition({ x: event.clientX, y: event.clientY }))
  }

  return (
    <div
      className={`h-full w-full ${connectingFrom ? 'cursor-crosshair' : ''}`}
      data-testid="canvas"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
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
        onEdgeDoubleClick={(_, edge) => setEditingEdge(edge.id)}
        onNodeDragStart={beginDrag}
        onNodeDragStop={endDrag}
        onDragOver={onDragOver}
        onDrop={onDrop}
        nodeOrigin={[0.5, 0.5]}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        zoomOnDoubleClick={false}
        deleteKeyCode={['Delete', 'Backspace']}
        forceColorMode={colorScheme}
      >
        <Background />
        {connectingFrom && (
          <Panel position="top-center">
            <Paper shadow="sm" withBorder className="px-3 py-1">
              <Text size="sm">Cliquez sur l’élément cible — Échap pour annuler</Text>
            </Paper>
          </Panel>
        )}
      </ReactFlow>
    </div>
  )
}
