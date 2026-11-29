import { Text, TextInput } from '@mantine/core'
import { NodeResizer, type NodeProps } from '@xyflow/react'
import { GROUP_MIN_SIZE } from '../model/factories'
import type { DiagramGroup } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { useInlineEdit } from './useInlineEdit'

/** Cadre nommé, derrière les éléments ; le déplacer emmène son contenu (cf. diagramStore). */
export function GroupNode({ id, data, selected }: NodeProps<DiagramGroup>) {
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const beginDrag = useDiagramStore((state) => state.beginDrag)
  const endDrag = useDiagramStore((state) => state.endDrag)
  const replaying = useReplayStore((state) => state.active)
  const edit = useInlineEdit(data.label, (value) => setNodeText(id, value.trim() || 'Groupe'))

  return (
    <div
      data-testid="group-node"
      className={`h-full w-full rounded-lg border-2 border-dashed bg-gray-500/5 ${
        selected ? 'border-blue-500' : 'border-gray-400 dark:border-gray-500'
      }`}
    >
      <NodeResizer
        isVisible={selected && !replaying}
        minWidth={GROUP_MIN_SIZE.width}
        minHeight={GROUP_MIN_SIZE.height}
        onResizeStart={() => beginDrag()}
        onResizeEnd={() => endDrag()}
      />
      <div className="px-2 pt-1" onDoubleClick={replaying ? undefined : edit.start}>
        {edit.editing ? (
          <TextInput
            size="xs"
            autoFocus
            aria-label="Nom du groupe"
            value={edit.draft}
            onChange={(event) => edit.setDraft(event.currentTarget.value)}
            onFocus={(event) => event.currentTarget.select()}
            onBlur={() => edit.finish(true)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') edit.finish(true)
              if (event.key === 'Escape') edit.finish(false)
            }}
            className="nodrag w-48"
          />
        ) : (
          <Text size="sm" className="font-medium text-gray-600 select-none dark:text-gray-300">
            {data.label}
          </Text>
        )}
      </div>
    </div>
  )
}
