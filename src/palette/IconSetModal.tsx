import { Badge, Button, Chip, Modal, SegmentedControl, Text, TextInput } from '@mantine/core'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ICONS, iconLabel } from '../model/icons'
import {
  DEFAULT_ICON_SET,
  SELECTABLE_ICONS,
  hasIcon,
  matchesIcon,
  toggleIcon,
  type IconSet,
} from '../model/iconSet'
import { isElement, type ElementKind, type IconKey } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'

type Filter = 'all' | 'set'

const KINDS: { kind: ElementKind; label: 'iconSet.actor' | 'iconSet.workObject' }[] = [
  { kind: 'actor', label: 'iconSet.actor' },
  { kind: 'workObject', label: 'iconSet.workObject' },
]

/** Choix des icônes de la palette de la story : chacune en acteur, en objet ou absente. */
export function IconSetModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Modal opened={opened} onClose={onClose} title={t('iconSet.title')} size="xl">
      {/* Monté à chaque ouverture : le brouillon repart du jeu de la story. */}
      {opened && <IconSetEditor onClose={onClose} />}
    </Modal>
  )
}

function IconSetEditor({ onClose }: { onClose: () => void }) {
  const current = useDiagramStore((state) => state.iconSet)
  const { t } = useTranslation()
  const setIconSet = useDiagramStore((state) => state.setIconSet)
  const nodes = useDiagramStore((state) => state.nodes)
  const [draft, setDraft] = useState<IconSet>(current)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  const used = useMemo(
    () => new Set(nodes.filter(isElement).map((node) => node.data.icon)),
    [nodes],
  )
  const shown = SELECTABLE_ICONS.filter(
    (icon) =>
      matchesIcon(icon, query) &&
      (filter === 'all' || KINDS.some(({ kind }) => hasIcon(draft, kind, icon))),
  )

  const apply = () => {
    setIconSet(draft)
    onClose()
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <TextInput
          data-autofocus
          aria-label={t('common.searchIcon')}
          placeholder={t('iconSet.searchPlaceholder')}
          leftSection={<Search size={16} />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className="min-w-48 flex-1"
        />
        <SegmentedControl
          aria-label={t('iconSet.filter')}
          value={filter}
          onChange={(value) => setFilter(value as Filter)}
          data={[
            { label: t('iconSet.all'), value: 'all' },
            { label: t('iconSet.inPalette'), value: 'set' },
          ]}
        />
      </div>

      <div className="grid max-h-[55vh] grid-cols-1 gap-x-4 gap-y-1 overflow-y-auto pr-1 md:grid-cols-2">
        {shown.map((icon) => (
          <IconRow
            key={icon}
            icon={icon}
            set={draft}
            used={used.has(icon)}
            onToggle={(kind, enabled) =>
              setDraft((current) => toggleIcon(current, kind, icon, enabled))
            }
          />
        ))}
        {shown.length === 0 && (
          <Text size="sm" c="dimmed" className="py-6 text-center md:col-span-2">
            {t('common.noIconMatch')}
          </Text>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
        <Text size="sm" c="dimmed" className="flex-1">
          {t('iconSet.actorCount', { count: draft.actors.length })} ·{' '}
          {t('iconSet.workObjectCount', { count: draft.workObjects.length })}
        </Text>
        <Button variant="subtle" color="gray" onClick={() => setDraft(DEFAULT_ICON_SET)}>
          {t('iconSet.defaultSet')}
        </Button>
        <Button variant="default" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button onClick={apply}>{t('common.apply')}</Button>
      </div>
    </div>
  )
}

/** Une icône du catalogue : proposée comme acteur, comme objet, les deux, ou pas du tout. */
function IconRow({
  icon,
  set,
  used,
  onToggle,
}: {
  icon: IconKey
  set: IconSet
  used: boolean
  onToggle: (kind: ElementKind, enabled: boolean) => void
}) {
  const { t } = useTranslation()
  const { Icon, egon } = ICONS[icon]
  const label = iconLabel(icon)
  return (
    <div className="flex items-center gap-2 rounded px-1 py-1 hover:bg-gray-50 dark:hover:bg-gray-800">
      <Icon size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <Text size="sm" truncate title={egon ? t('iconSet.egonName', { label, egon }) : label}>
          {label}
        </Text>
      </div>
      {used && (
        <Badge size="xs" variant="light" color="gray">
          {t('iconSet.used')}
        </Badge>
      )}
      <div role="group" aria-label={t('iconSet.kindsOf', { label })} className="flex gap-1">
        {KINDS.map(({ kind, label: kindLabel }) => (
          <Chip
            key={kind}
            size="xs"
            checked={hasIcon(set, kind, icon)}
            onChange={(checked) => onToggle(kind, checked)}
          >
            {t(kindLabel)}
          </Chip>
        ))}
      </div>
    </div>
  )
}
