import { Text, Textarea } from '@mantine/core'
import type { NodeProps } from '@xyflow/react'
import type { DiagramAnnotation } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { NodeHandles } from './NodeHandles'
import { useInlineEdit } from './useInlineEdit'
import { useTranslation } from 'react-i18next'

/** Note libre, reliable (trait pointillé) à un élément ou un groupe. */
export function AnnotationNode({ id, data, selected }: NodeProps<DiagramAnnotation>) {
  const { t } = useTranslation()
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const replaying = useReplayStore((state) => state.active)
  const edit = useInlineEdit(data.text, (value) =>
    setNodeText(id, value.trim() || t('defaults.note')),
  )

  return (
    <div
      data-testid="annotation-node"
      onDoubleClick={replaying ? undefined : edit.start}
      className={`group w-[180px] rounded-sm border-l-2 border-gray-500 py-1 pl-2 dark:border-gray-400 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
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
