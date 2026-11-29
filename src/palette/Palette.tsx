import { ActionIcon, Text, Tooltip } from '@mantine/core'
import { Settings2, type LucideIcon } from 'lucide-react'
import { useState, type DragEvent } from 'react'
import { ICON_DRAG_MIME, ICONS, TOOLS, iconDragData } from '../model/icons'
import type { ElementKind, IconKey } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { IconSetModal } from './IconSetModal'

/** `data` : contenu glissé vers le canvas (`actor:person`, `tool:group`…). */
type PaletteEntry = { data: string; label: string; Icon: LucideIcon }

const iconEntries = (kind: ElementKind, keys: IconKey[]): PaletteEntry[] =>
  keys.map((key) => ({
    data: iconDragData(kind, key),
    label: ICONS[key].label,
    Icon: ICONS[key].Icon,
  }))

const TOOL_ENTRIES: PaletteEntry[] = TOOLS.map(({ key, label, Icon }) => ({
  data: key,
  label,
  Icon,
}))

function PaletteItem({ item }: { item: PaletteEntry }) {
  // Pendant le replay, la palette est inactive (lecture seule).
  const replaying = useReplayStore((state) => state.active)
  const onDragStart = (event: DragEvent) => {
    event.dataTransfer.setData(ICON_DRAG_MIME, item.data)
    event.dataTransfer.effectAllowed = 'copy'
  }

  return (
    <Tooltip label={item.label} position="right" withArrow>
      <ActionIcon
        variant="light"
        size="xl"
        aria-label={item.label}
        draggable={!replaying}
        onDragStart={onDragStart}
        className={replaying ? 'opacity-50' : 'cursor-grab'}
      >
        <item.Icon size={24} strokeWidth={1.5} />
      </ActionIcon>
    </Tooltip>
  )
}

export function Palette() {
  const iconSet = useDiagramStore((state) => state.iconSet)
  const replaying = useReplayStore((state) => state.active)
  const [configuring, setConfiguring] = useState(false)
  const sections = [
    { title: 'Acteurs', items: iconEntries('actor', iconSet.actors) },
    { title: 'Objets', items: iconEntries('workObject', iconSet.workObjects) },
    { title: 'Contexte', items: TOOL_ENTRIES },
  ]

  return (
    <nav aria-label="Palette" className="flex flex-col items-center gap-4 overflow-y-auto py-4">
      {sections.map((section) => (
        <section key={section.title} className="flex flex-col items-center gap-2">
          <Text size="xs" className="font-semibold text-gray-500 uppercase dark:text-gray-400">
            {section.title}
          </Text>
          {section.items.map((item) => (
            <PaletteItem key={item.data} item={item} />
          ))}
        </section>
      ))}
      <Tooltip label="Configurer les icônes" position="right" withArrow>
        <ActionIcon
          variant="subtle"
          color="gray"
          size="lg"
          aria-label="Configurer les icônes"
          disabled={replaying}
          onClick={() => setConfiguring(true)}
        >
          <Settings2 size={18} />
        </ActionIcon>
      </Tooltip>
      <IconSetModal opened={configuring} onClose={() => setConfiguring(false)} />
    </nav>
  )
}
