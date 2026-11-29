import { Text, Textarea } from '@mantine/core'
import { Handle, Position, useConnection, type NodeProps } from '@xyflow/react'
import { canConnect } from '../model/activities'
import type { DiagramAnnotation } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { useInlineEdit } from './useInlineEdit'

const HANDLES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

/** Note libre, reliable (trait pointillé) à un élément ou un groupe. */
export function AnnotationNode({ id, data, selected }: NodeProps<DiagramAnnotation>) {
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const replaying = useReplayStore((state) => state.active)
  const edit = useInlineEdit(data.text, (value) => setNodeText(id, value.trim() || 'Note'))

  // Mêmes règles que les éléments : poignées masquées si l'annotation ne peut pas être la cible.
  const dragSourceId = useConnection((connection) =>
    connection.inProgress ? connection.fromNode.id : null,
  )
  const connectingFrom = useDiagramStore((state) => state.connectingFrom)
  const sourceId = dragSourceId ?? connectingFrom
  const invalidTarget = useDiagramStore((state) => {
    if (!sourceId || sourceId === id) return false
    const source = state.nodes.find((node) => node.id === sourceId)
    const self = state.nodes.find((node) => node.id === id)
    return !canConnect(source, self)
  })
  const hideHandles = invalidTarget || replaying

  return (
    <div
      data-testid="annotation-node"
      onDoubleClick={replaying ? undefined : edit.start}
      className={`group w-[180px] rounded-sm border-l-2 border-gray-500 py-1 pl-2 dark:border-gray-400 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      {HANDLES.map((position) => (
        <Handle
          key={position}
          id={position}
          type="source"
          position={position}
          isConnectableEnd={!hideHandles}
          className={hideHandles ? 'invisible' : 'opacity-0 group-hover:opacity-100'}
        />
      ))}
      {edit.editing ? (
        <Textarea
          size="xs"
          autosize
          minRows={2}
          autoFocus
          aria-label="Texte de l’annotation"
          value={edit.draft}
          onChange={(event) => edit.setDraft(event.currentTarget.value)}
          onBlur={() => edit.finish(true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) edit.finish(true)
            if (event.key === 'Escape') edit.finish(false)
          }}
          className="nodrag nowheel"
        />
      ) : (
        <Text
          size="sm"
          className="whitespace-pre-wrap text-gray-700 select-none dark:text-gray-200"
        >
          {data.text}
        </Text>
      )}
    </div>
  )
}
