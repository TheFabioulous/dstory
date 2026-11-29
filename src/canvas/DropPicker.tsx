import { Popover } from '@mantine/core'
import { isElement, type ElementKind } from '../model/types'
import { IconPicker } from '../palette/IconPicker'
import { useDiagramStore } from '../store/diagramStore'

const OPPOSITE: Record<ElementKind, ElementKind> = { actor: 'workObject', workObject: 'actor' }

/**
 * Flèche lâchée dans le vide : choix de l'icône du nouvel élément (type opposé à la source),
 * créé à cet endroit et relié ; la saisie du verbe s'ouvre ensuite.
 */
export function DropPicker({
  snap,
}: {
  snap: (point: { x: number; y: number }) => { x: number; y: number }
}) {
  const drop = useDiagramStore((state) => state.pendingDrop)
  const source = useDiagramStore((state) =>
    state.pendingDrop
      ? state.nodes.find((node) => node.id === state.pendingDrop?.sourceId)
      : undefined,
  )
  const setPendingDrop = useDiagramStore((state) => state.setPendingDrop)
  const addConnectedElement = useDiagramStore((state) => state.addConnectedElement)
  if (!drop || !isElement(source)) return null
  const kind = OPPOSITE[source.data.kind]

  return (
    <Popover
      opened
      onChange={(opened) => !opened && setPendingDrop(null)}
      onClose={() => setPendingDrop(null)}
      position="bottom-start"
      shadow="md"
      trapFocus
      withArrow
    >
      <Popover.Target>
        {/* Ancre de taille nulle au point de lâcher. */}
        <div className="fixed size-0" style={{ left: drop.screen.x, top: drop.screen.y }} />
      </Popover.Target>
      <Popover.Dropdown>
        <IconPicker
          kind={kind}
          onPick={(icon) => addConnectedElement(drop.sourceId, kind, icon, snap(drop.position))}
        />
      </Popover.Dropdown>
    </Popover>
  )
}
