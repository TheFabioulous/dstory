import {
  Box,
  Calendar,
  CircleUserRound,
  Folder,
  Info,
  Phone,
  SquareDashed,
  StickyNote,
  Database,
  FileText,
  Mail,
  MessageSquare,
  Monitor,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { EGON_CATALOG, type EgonCatalogKey } from './egonIcons'
import type { ElementKind } from './types'

export type IconDefinition = {
  key: IconKey
  /** Type proposé dans la palette ; absent pour les icônes reprises d'egon (acteur ou objet). */
  kind?: ElementKind
  label: string
  Icon: LucideIcon
  /** Absente de la palette (icône de repli ou reprise d'egon). */
  hidden?: boolean
}

type PaletteIconKey =
  | 'person'
  | 'group'
  | 'system'
  | 'otherActor'
  | 'document'
  | 'mail'
  | 'conversation'
  | 'calendar'
  | 'database'
  | 'folder'
  | 'call'
  | 'info'
  | 'otherObject'

export type IconKey = PaletteIconKey | EgonCatalogKey

const PALETTE_ICONS: Record<PaletteIconKey, IconDefinition> = {
  person: { key: 'person', kind: 'actor', label: 'Personne', Icon: User },
  group: { key: 'group', kind: 'actor', label: 'Groupe', Icon: Users },
  system: { key: 'system', kind: 'actor', label: 'Système', Icon: Monitor },
  otherActor: {
    key: 'otherActor',
    kind: 'actor',
    label: 'Autre acteur',
    Icon: CircleUserRound,
    hidden: true,
  },
  document: { key: 'document', kind: 'workObject', label: 'Document', Icon: FileText },
  mail: { key: 'mail', kind: 'workObject', label: 'Email', Icon: Mail },
  conversation: {
    key: 'conversation',
    kind: 'workObject',
    label: 'Conversation',
    Icon: MessageSquare,
  },
  calendar: { key: 'calendar', kind: 'workObject', label: 'Rendez-vous', Icon: Calendar },
  database: { key: 'database', kind: 'workObject', label: 'Données', Icon: Database },
  folder: { key: 'folder', kind: 'workObject', label: 'Dossier', Icon: Folder },
  call: { key: 'call', kind: 'workObject', label: 'Appel', Icon: Phone },
  info: { key: 'info', kind: 'workObject', label: 'Info', Icon: Info },
  otherObject: {
    key: 'otherObject',
    kind: 'workObject',
    label: 'Autre objet',
    Icon: Box,
    hidden: true,
  },
}

const CATALOG_ICONS = Object.fromEntries(
  Object.entries(EGON_CATALOG).map(([key, { label, Icon }]) => [
    key,
    { key: key as EgonCatalogKey, label, Icon, hidden: true },
  ]),
) as Record<EgonCatalogKey, IconDefinition>

/** Registre de toutes les icônes : la palette, puis le catalogue egon. */
export const ICONS: Record<IconKey, IconDefinition> = { ...PALETTE_ICONS, ...CATALOG_ICONS }

/** Icône de repli par type, pour une icône importée inconnue. */
export const FALLBACK_ICON: Record<ElementKind, IconKey> = {
  actor: 'otherActor',
  workObject: 'otherObject',
}

/** Icônes intégrées d'egon.io (suffixe du type `domainStory:actor…` / `…workObject…`) → dstory. */
export const EGON_ICONS: Record<string, IconKey> = {
  Person: 'person',
  Group: 'group',
  System: 'system',
  Document: 'document',
  Email: 'mail',
  Conversation: 'conversation',
  Calendar: 'calendar',
  Folder: 'folder',
  Call: 'call',
  Info: 'info',
  ...Object.fromEntries(
    Object.entries(EGON_CATALOG).map(([key, { egon }]) => [egon, key as EgonCatalogKey]),
  ),
}

/** Type par défaut d'un élément créé avec cette icône. */
export const defaultKindOf = (icon: IconKey): ElementKind => ICONS[icon].kind ?? 'workObject'

/** Icônes proposées dans la palette (sans les icônes de repli). */
export const iconsOfKind = (kind: ElementKind): IconDefinition[] =>
  Object.values(ICONS).filter((icon) => icon.kind === kind && !icon.hidden)

export const isIconKey = (value: string): value is IconKey => Object.hasOwn(ICONS, value)

/** Type MIME utilisé pour le drag & drop depuis la palette. */
export const ICON_DRAG_MIME = 'application/x-dstory-icon'

/** Outils de contexte de la palette (hors acteurs et objets). */
export type ToolKey = 'tool:group' | 'tool:annotation'
export const TOOLS: { key: ToolKey; label: string; Icon: LucideIcon }[] = [
  { key: 'tool:group', label: 'Cadre de groupe', Icon: SquareDashed },
  { key: 'tool:annotation', label: 'Annotation', Icon: StickyNote },
]
export const isToolKey = (value: string): value is ToolKey =>
  TOOLS.some((tool) => tool.key === value)
