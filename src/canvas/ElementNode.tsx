import { ActionIcon, Popover, Text, TextInput, Tooltip } from '@mantine/core'
import { Handle, NodeToolbar, Position, useConnection, type NodeProps } from '@xyflow/react'
import { MoveUpRight, Shapes } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { canConnect } from '../model/activities'
import { ICONS } from '../model/icons'
import { IconPicker } from '../palette/IconPicker'
import type { DiagramElement } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'

const HANDLES = [Position.Top, Position.Right, Position.Bottom, Position.Left]

export function ElementNode({ id, data, selected }: NodeProps<DiagramElement>) {
  const setNodeText = useDiagramStore((state) => state.setNodeText)
  const startConnecting = useDiagramStore((state) => state.startConnecting)
  const setElementIcon = useDiagramStore((state) => state.setElementIcon)
  const [picking, setPicking] = useState(false)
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
      <NodeToolbar isVisible={selected && !editing && !replaying} position={Position.Top}>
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
            opened={picking && selected}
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
        </div>
      </NodeToolbar>
      {HANDLES.map((position) => (
        <Handle
          key={position}
          id={position}
          type="source"
          position={position}
          isConnectableEnd={!invalidTarget && !replaying}
          className={invalidTarget || replaying ? 'invisible' : 'opacity-0 group-hover:opacity-100'}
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
