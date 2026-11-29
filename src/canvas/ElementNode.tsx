import { ActionIcon, Popover, Text, TextInput, Tooltip } from '@mantine/core'
import {
  Handle,
  NodeToolbar,
  Position,
  useConnection,
  useViewportStore,
  type NodeProps,
} from '@xyflow/react'
import { MoveUpRight, Shapes } from 'lucide-react'
import { useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { canConnect } from '../model/activities'
import { ICONS } from '../model/icons'
import { IconPicker } from '../palette/IconPicker'
import { FrameSelectionButton } from './SelectionToolbar'
import type { DiagramElement } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'

const HANDLES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

/**
 * Poignée de 12 px, grossie au survol, avec une zone de clic invisible d'environ 28 px
 * (pseudo-élément) : plus facile à attraper qu'un point de 6 px.
 */
const HANDLE_CLASS =
  "size-3 scale-(--handle-scale) border-2 border-white bg-blue-500 transition-[opacity,scale] hover:scale-[calc(var(--handle-scale)*1.5)] dark:border-gray-900 before:absolute before:-inset-2 before:rounded-full before:content-['']"

/** Dézoomé, la poignée garde une taille utilisable à l'écran (jusqu'à ×2,5), par paliers de ¼. */
const handleScale = (zoom: number) => Math.round(Math.min(Math.max(1 / zoom, 1), 2.5) * 4) / 4

export function ElementNode({ id, data, selected }: NodeProps<DiagramElement>) {
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const startConnecting = useDiagramStore((state) => state.startConnecting)
  const setElementIcon = useDiagramStore((state) => state.setElementIcon)
  const scale = useViewportStore((state) => handleScale(state.transform[2]))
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

  // Source de la connexion en cours : drag depuis une poignée, ou mode « Connecter ».
  const dragSourceId = useConnection((connection) =>
    connection.inProgress ? connection.fromNode.id : null,
  )
  const connectingFrom = useDiagramStore((state) => state.connectingFrom)
  const sourceId = dragSourceId ?? connectingFrom
  // Cet élément ne peut pas recevoir la connexion (ex. acteur → acteur) : ses poignées sont masquées.
  const replaying = useReplayStore((state) => state.active)
  const invalidTarget = useDiagramStore((state) => {
    if (!sourceId || sourceId === id) return false
    const source = state.nodes.find((node) => node.id === sourceId)
    const self = state.nodes.find((node) => node.id === id)
    return !canConnect(source, self)
  })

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
      onDoubleClick={replaying ? undefined : startEditing}
      className={`group flex flex-col items-center gap-1 rounded-md p-2 ${
        selected ? 'ring-2 ring-blue-500' : ''
      }`}
    >
      <NodeToolbar
        isVisible={selected && soleSelection && !editing && !replaying}
        position={Position.Top}
      >
        <div className="flex gap-1">
          <Tooltip label="Connecter">
            <ActionIcon
              variant="default"
              size="md"
              aria-label="Connecter"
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
              <Tooltip label="Changer l’icône" disabled={picking}>
                <ActionIcon
                  variant="default"
                  size="md"
                  aria-label="Changer l’icône"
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
          <FrameSelectionButton ids={[id]} />
        </div>
      </NodeToolbar>
      {HANDLES.map((position) => (
        <Handle
          key={position}
          id={position}
          type="source"
          position={position}
          isConnectableEnd={!invalidTarget && !replaying}
          style={{ '--handle-scale': scale } as CSSProperties}
          className={`${HANDLE_CLASS} ${
            invalidTarget || replaying
              ? 'invisible'
              : selected
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100'
          }`}
        />
      ))}
      <Icon size={40} strokeWidth={1.5} className="text-gray-800 dark:text-gray-100" />
      {editing ? (
        <TextInput
          size="xs"
          autoFocus
          aria-label="Libellé"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          onBlur={() => finish(true)}
          onFocus={(event) => event.currentTarget.select()}
          className="nodrag w-32"
        />
      ) : (
        <Text size="sm" className="max-w-32 text-center break-words select-none">
          {data.label}
        </Text>
      )}
    </div>
  )
}
