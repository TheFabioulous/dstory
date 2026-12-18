import { ActionIcon, Paper, Popover, Text, TextInput, Tooltip } from '@mantine/core'
import { NodeToolbar, Position, type NodeProps } from '@xyflow/react'
import { MoveUpRight, Shapes } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { COLORS } from '../model/colors'
import { ICONS, iconLabel } from '../model/icons'
import { IconPicker } from '../palette/IconPicker'
import { ColorButton } from './ColorButton'
import { NodeHandles } from './NodeHandles'
import { FrameSelectionButton } from './SelectionToolbar'
import type { DiagramElement } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useTranslation } from 'react-i18next'
import { useReadOnly } from '../app/readOnly'
import { DefinitionField } from '../app/DefinitionField'
import { useDefinition } from '../app/useDefinitions'

export function ElementNode({ id, data, selected }: NodeProps<DiagramElement>) {
  const { t } = useTranslation()
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const startConnecting = useDiagramStore((state) => state.startConnecting)
  const setElementIcon = useDiagramStore((state) => state.setElementIcon)
  const [picking, setPicking] = useState(false)
  // Plusieurs nœuds sélectionnés : c'est la barre de la sélection qui s'affiche (SelectionToolbar).
  const soleSelection = useDiagramStore(
    (state) => state.nodes.filter((node) => node.selected).length <= 1,
  )
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(data.label)
  // Évite un double traitement quand Entrée/Échap est suivi du blur provoqué par le démontage.
  const settled = useRef(false)
  const { Icon } = ICONS[data.icon]
  // Définition du dictionnaire, en infobulle sur le nom (aussi en replay et en aperçu partagé).
  const name = data.label.trim() || iconLabel(data.icon)
  const definition = useDefinition(name)

  const readOnly = useReadOnly()

  const startEditing = () => {
    settled.current = false
    setDraft(data.label)
    setEditing(true)
  }

  const finish = (commit: boolean) => {
    if (settled.current) return
    settled.current = true
    const label = draft.trim()
    if (commit && label) setNodeText(id, label)
    setEditing(false)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') finish(true)
    if (event.key === 'Escape') finish(false)
  }

  return (
    <div
      data-testid="element-node"
      onDoubleClick={readOnly ? undefined : startEditing}
      className={`group flex flex-col items-center gap-1 rounded-md p-2 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      <NodeToolbar
        isVisible={selected && soleSelection && !editing && !readOnly}
        position={Position.Top}
      >
        <div className="flex flex-col items-center gap-1">
          <div className="flex gap-1">
            <Tooltip label={t('canvas.connect')}>
              <ActionIcon
                variant="default"
                size="md"
                aria-label={t('canvas.connect')}
                onClick={() => startConnecting(id)}
              >
                <MoveUpRight size={16} />
              </ActionIcon>
            </Tooltip>
            <Popover
              // Fermé dès que l'élément est désélectionné (la barre disparaît).
              opened={picking && selected && soleSelection}
              onChange={setPicking}
              position="bottom"
              shadow="md"
              trapFocus
              withArrow
            >
              <Popover.Target>
                <Tooltip label={t('canvas.changeIcon')} disabled={picking}>
                  <ActionIcon
                    variant="default"
                    size="md"
                    aria-label={t('canvas.changeIcon')}
                    onClick={() => setPicking((open) => !open)}
                  >
                    <Shapes size={16} />
                  </ActionIcon>
                </Tooltip>
              </Popover.Target>
              <Popover.Dropdown>
                <IconPicker
                  kind={data.kind}
                  value={data.icon}
                  onPick={(icon) => {
                    setElementIcon(id, icon)
                    setPicking(false)
                  }}
                />
              </Popover.Dropdown>
            </Popover>
            <ColorButton ids={[id]} current={data.color ?? null} />
            <FrameSelectionButton ids={[id]} />
          </div>
          {/* Sous les icônes : la définition du nom, à modifier d'un clic. */}
          <Paper withBorder shadow="xs" className="w-fit max-w-64 px-2 py-1">
            <DefinitionField name={name} definition={definition} editable fieldClassName="w-60" />
          </Paper>
        </div>
      </NodeToolbar>
      <NodeHandles id={id} selected={selected} />
      <Icon
        size={40}
        strokeWidth={1.5}
        className={data.color ? COLORS[data.color].iconClass : 'text-gray-800 dark:text-gray-100'}
      />
      {editing ? (
        <TextInput
          size="xs"
          autoFocus
          aria-label={t('canvas.label')}
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          onBlur={() => finish(true)}
          onFocus={(event) => event.currentTarget.select()}
          className="nodrag w-32"
        />
      ) : (
        <Tooltip
          label={definition}
          disabled={!definition}
          multiline
          w={260}
          openDelay={300}
          withArrow
          position="bottom"
        >
          <Text size="sm" className="max-w-32 text-center break-words select-none">
            {data.label}
          </Text>
        </Tooltip>
      )}
    </div>
  )
}
