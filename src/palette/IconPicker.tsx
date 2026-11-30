import { ActionIcon, Text, TextInput, Tooltip } from '@mantine/core'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ICONS, iconLabel } from '../model/icons'
import { ICON_SET_LIST, SELECTABLE_ICONS, matchesIcon } from '../model/iconSet'
import type { ElementKind, IconKey } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'

/**
 * Choix d'une icône pour un élément : d'abord celles de la palette pour son type, puis toutes
 * les autres. Le type de l'élément (acteur / objet) ne change pas.
 */
export function IconPicker({
  kind,
  value,
  onPick,
}: {
  kind: ElementKind
  /** Icône actuelle, mise en avant ; absente pour une création. */
  value?: IconKey
  onPick: (icon: IconKey) => void
}) {
  const iconSet = useDiagramStore((state) => state.iconSet)
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const inPalette = iconSet[ICON_SET_LIST[kind]]
  const others = SELECTABLE_ICONS.filter((icon) => !inPalette.includes(icon))
  const sections = [
    {
      title: kind === 'actor' ? t('iconPicker.paletteActors') : t('iconPicker.paletteWorkObjects'),
      icons: inPalette,
    },
    { title: t('iconPicker.others'), icons: others },
  ].map((section) => ({
    ...section,
    icons: section.icons.filter((icon) => matchesIcon(icon, query)),
  }))
  const empty = sections.every((section) => section.icons.length === 0)

  return (
    <div className="flex w-80 flex-col gap-2">
      <TextInput
        data-autofocus
        size="xs"
        aria-label={t('common.searchIcon')}
        placeholder={t('common.searchIcon')}
        leftSection={<Search size={14} />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <div className="flex max-h-72 flex-col gap-2 overflow-y-auto">
        {sections.map(
          (section) =>
            section.icons.length > 0 && (
              <section key={section.title} className="flex flex-col gap-1">
                <Text size="xs" c="dimmed" className="font-semibold">
                  {section.title}
                </Text>
                <div className="grid grid-cols-8 gap-1">
                  {section.icons.map((icon) => {
                    const { Icon } = ICONS[icon]
                    const label = iconLabel(icon)
                    return (
                      <Tooltip key={icon} label={label} withinPortal openDelay={300}>
                        <ActionIcon
                          variant={icon === value ? 'filled' : 'subtle'}
                          color={icon === value ? undefined : 'gray'}
                          size="lg"
                          aria-label={label}
                          aria-pressed={icon === value}
                          onClick={() => onPick(icon)}
                        >
                          <Icon size={20} strokeWidth={1.5} />
                        </ActionIcon>
                      </Tooltip>
                    )
                  })}
                </div>
              </section>
            ),
        )}
        {empty && (
          <Text size="sm" c="dimmed" className="py-4 text-center">
            {t('common.noIconMatch')}
          </Text>
        )}
      </div>
    </div>
  )
}
