import { Text, TextInput } from '@mantine/core'
import { NodeResizer, NodeToolbar, Position, type NodeProps } from '@xyflow/react'
import { COLORS } from '../model/colors'
import { GROUP_MIN_SIZE } from '../model/factories'
import type { DiagramGroup } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { ColorButton } from './ColorButton'
import { useInlineEdit } from './useInlineEdit'
import { useTranslation } from 'react-i18next'

/** Cadre nommé, derrière les éléments ; le déplacer emmène son contenu (cf. diagramStore). */
export function GroupNode({ id, data, selected }: NodeProps<DiagramGroup>) {
  const { t } = useTranslation()
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const beginDrag = useDiagramStore((state) => state.beginDrag)
  const endDrag = useDiagramStore((state) => state.endDrag)
  const replaying = useReplayStore((state) => state.active)
  const edit = useInlineEdit(data.label, (value) =>
    setNodeText(id, value.trim() || t('defaults.group')),
  )
  // Plusieurs nœuds sélectionnés : c'est la barre de la sélection qui s'affiche (SelectionToolbar).
  const soleSelection = useDiagramStore(
    (state) => state.nodes.filter((node) => node.selected).length <= 1,
  )
  const frame = data.color
    ? COLORS[data.color].frameClass
    : 'border-gray-400 bg-gray-500/5 dark:border-gray-500'

  return (
    <div
      data-testid="group-node"
      // Sélection : anneau bleu (comme les éléments), le cadre garde sa couleur.
      className={`h-full w-full rounded-lg border-2 border-dashed ${frame} ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      <NodeToolbar
        isVisible={selected && soleSelection && !edit.editing && !replaying}
        position={Position.Top}
      >
        <ColorButton ids={[id]} current={data.color ?? null} />
      </NodeToolbar>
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
            aria-label={t('canvas.groupName')}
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
