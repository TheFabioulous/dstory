import { Badge, Button, Modal, SegmentedControl, Text, TextInput } from '@mantine/core'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ICONS } from '../model/icons'
import {
  DEFAULT_ICON_SET,
  SELECTABLE_ICONS,
  iconPlace,
  matchesIcon,
  placeIcon,
  type IconSet,
} from '../model/iconSet'
import { isElement, type ElementKind, type IconKey } from '../model/types'
import { useDiagramStore } from '../store/diagramStore'

type Place = ElementKind | 'none'
type Filter = 'all' | 'set'

const PLACES: { label: string; value: Place }[] = [
  { label: 'Acteur', value: 'actor' },
  { label: 'Objet', value: 'workObject' },
  { label: 'Absente', value: 'none' },
]

const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`

/** Choix des icônes de la palette de la story : chacune en acteur, en objet ou absente. */
export function IconSetModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal opened={opened} onClose={onClose} title="Icônes de la palette" size="xl">
      {/* Monté à chaque ouverture : le brouillon repart du jeu de la story. */}
      {opened && <IconSetEditor onClose={onClose} />}
    </Modal>
  )
}

function IconSetEditor({ onClose }: { onClose: () => void }) {
  const current = useDiagramStore((state) => state.iconSet)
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
    (icon) => matchesIcon(icon, query) && (filter === 'all' || iconPlace(draft, icon)),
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
          aria-label="Rechercher une icône"
          placeholder="Rechercher (français ou nom egon)"
          leftSection={<Search size={16} />}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className="min-w-48 flex-1"
        />
        <SegmentedControl
          aria-label="Filtre"
          value={filter}
          onChange={(value) => setFilter(value as Filter)}
          data={[
            { label: 'Toutes', value: 'all' },
            { label: 'Dans la palette', value: 'set' },
          ]}
        />
      </div>

      <div className="grid max-h-[55vh] grid-cols-1 gap-x-4 gap-y-1 overflow-y-auto pr-1 md:grid-cols-2">
        {shown.map((icon) => (
          <IconRow
            key={icon}
            icon={icon}
            place={iconPlace(draft, icon) ?? 'none'}
            used={used.has(icon)}
            onChange={(place) =>
              setDraft((set) => placeIcon(set, icon, place === 'none' ? null : place))
            }
          />
        ))}
        {shown.length === 0 && (
          <Text size="sm" c="dimmed" className="py-6 text-center md:col-span-2">
            Aucune icône ne correspond.
          </Text>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3 dark:border-gray-700">
        <Text size="sm" c="dimmed" className="flex-1">
          {plural(draft.actors.length, 'acteur')} · {plural(draft.workObjects.length, 'objet')}
        </Text>
        <Button variant="subtle" color="gray" onClick={() => setDraft(DEFAULT_ICON_SET)}>
          Jeu par défaut
        </Button>
        <Button variant="default" onClick={onClose}>
          Annuler
        </Button>
        <Button onClick={apply}>Appliquer</Button>
      </div>
    </div>
  )
}

function IconRow({
  icon,
  place,
  used,
  onChange,
}: {
  icon: IconKey
  place: Place
  used: boolean
  onChange: (place: Place) => void
}) {
  const { Icon, label, egon } = ICONS[icon]
  return (
    <div className="flex items-center gap-2 rounded px-1 py-1 hover:bg-gray-50 dark:hover:bg-gray-800">
      <Icon size={20} strokeWidth={1.5} className="shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <Text size="sm" truncate title={egon ? `${label} (egon : ${egon})` : label}>
          {label}
        </Text>
      </div>
      {used && (
        <Badge size="xs" variant="light" color="gray">
          utilisée
        </Badge>
      )}
      <SegmentedControl
        size="xs"
        aria-label={`Place de l’icône ${label}`}
        value={place}
        onChange={(value) => onChange(value as Place)}
        data={PLACES}
      />
    </div>
  )
}
