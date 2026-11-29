import { ActionIcon, Text, Tooltip } from '@mantine/core'
import type { LucideIcon } from 'lucide-react'
import type { DragEvent } from 'react'
import { ICON_DRAG_MIME, TOOLS, iconsOfKind } from '../model/icons'
import { useReplayStore } from '../store/replayStore'

type PaletteEntry = { key: string; label: string; Icon: LucideIcon }

const SECTIONS: { title: string; items: PaletteEntry[] }[] = [
  { title: 'Acteurs', items: iconsOfKind('actor') },
  { title: 'Objets', items: iconsOfKind('workObject') },
  { title: 'Contexte', items: TOOLS },
]

function PaletteItem({ item }: { item: PaletteEntry }) {
  // Pendant le replay, la palette est inactive (lecture seule).
  const replaying = useReplayStore((state) => state.active)
  const onDragStart = (event: DragEvent) => {
    event.dataTransfer.setData(ICON_DRAG_MIME, item.key)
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
  return (
    <nav aria-label="Palette" className="flex flex-col items-center gap-4 overflow-y-auto py-4">
      {SECTIONS.map((section) => (
        <section key={section.title} className="flex flex-col items-center gap-2">
          <Text size="xs" className="font-semibold text-gray-500 uppercase dark:text-gray-400">
            {section.title}
          </Text>
          {section.items.map((item) => (
            <PaletteItem key={item.key} item={item} />
          ))}
        </section>
      ))}
    </nav>
  )
}
