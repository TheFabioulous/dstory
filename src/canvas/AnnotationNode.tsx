import { Text, Textarea } from '@mantine/core'
import { NodeToolbar, Position, type NodeProps } from '@xyflow/react'
import { COLORS } from '../model/colors'
import type { DiagramAnnotation } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { ColorButton } from './ColorButton'
import { NodeHandles } from './NodeHandles'
import { useInlineEdit } from './useInlineEdit'
import { useTranslation } from 'react-i18next'
import { useReadOnly } from '../app/readOnly'

/** Note libre, reliable (trait pointillé) à un élément ou un groupe. */
export function AnnotationNode({ id, data, selected }: NodeProps<DiagramAnnotation>) {
  const { t } = useTranslation()
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const readOnly = useReadOnly()
  const edit = useInlineEdit(data.text, (value) =>
    setNodeText(id, value.trim() || t('defaults.note')),
  )
  // Plusieurs nœuds sélectionnés : c'est la barre de la sélection qui s'affiche (SelectionToolbar).
  const soleSelection = useDiagramStore(
    (state) => state.nodes.filter((node) => node.selected).length <= 1,
  )
  // Barre latérale colorée et fond légèrement teinté, comme les cadres.
  const bar = data.color ? COLORS[data.color].frameClass : 'border-gray-500 dark:border-gray-400'

  return (
    <div
      data-testid="annotation-node"
      onDoubleClick={readOnly ? undefined : edit.start}
      className={`group w-[180px] rounded-sm border-l-2 py-1 pl-2 ${bar} ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      <NodeToolbar
        isVisible={selected && soleSelection && !edit.editing && !readOnly}
        position={Position.Top}
      >
        <ColorButton ids={[id]} current={data.color ?? null} />
      </NodeToolbar>
      <NodeHandles id={id} selected={selected} />
      {edit.editing ? (
        <Textarea
          size="xs"
          autosize
          minRows={2}
          autoFocus
          aria-label={t('canvas.annotationText')}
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
