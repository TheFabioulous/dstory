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
import i18n, { LANGUAGES } from '../i18n'
import { EGON_CATALOG, type EgonCatalogKey } from './egonIcons'
import type { ElementKind } from './types'

export type IconDefinition = {
  key: IconKey
  Icon: LucideIcon
  /** Nom de l'icône intégrée équivalente chez egon.io (suffixe de `domainStory:actor…`). */
  egon?: string
}

type BaseIconKey =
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

export type IconKey = BaseIconKey | EgonCatalogKey

const BASE_ICONS: Record<BaseIconKey, IconDefinition> = {
  person: { key: 'person', Icon: User, egon: 'Person' },
  group: { key: 'group', Icon: Users, egon: 'Group' },
  system: { key: 'system', Icon: Monitor, egon: 'System' },
  otherActor: { key: 'otherActor', Icon: CircleUserRound },
  document: { key: 'document', Icon: FileText, egon: 'Document' },
  mail: { key: 'mail', Icon: Mail, egon: 'Email' },
  conversation: {
    key: 'conversation',
    Icon: MessageSquare,
    egon: 'Conversation',
  },
  calendar: { key: 'calendar', Icon: Calendar, egon: 'Calendar' },
  database: { key: 'database', Icon: Database },
  folder: { key: 'folder', Icon: Folder, egon: 'Folder' },
  call: { key: 'call', Icon: Phone, egon: 'Call' },
  info: { key: 'info', Icon: Info, egon: 'Info' },
  otherObject: { key: 'otherObject', Icon: Box },
}

const CATALOG_ICONS = Object.fromEntries(
  Object.entries(EGON_CATALOG).map(([key, icon]) => [key, { key, ...icon }]),
) as Record<EgonCatalogKey, IconDefinition>

/** Registre de toutes les icônes : celles d'origine, puis le catalogue repris d'egon. */
export const ICONS: Record<IconKey, IconDefinition> = { ...BASE_ICONS, ...CATALOG_ICONS }

/** Libellé d'une icône dans la langue courante (ou dans `lng`). */
export const iconLabel = (icon: IconKey, lng?: string) => i18n.t(`icons.${icon}`, { lng })

/** Libellés d'une icône dans toutes les langues (recherche, libellé « par défaut »). */
export const iconLabels = (icon: IconKey) =>
  LANGUAGES.map((language) => iconLabel(icon, language.code))

/** Icône de repli par type, pour une icône importée inconnue (absente des jeux d'icônes). */
export const FALLBACK_ICON: Record<ElementKind, IconKey> = {
  actor: 'otherActor',
  workObject: 'otherObject',
}

/** Icônes intégrées d'egon.io (suffixe du type `domainStory:actor…` / `…workObject…`) → DStory. */
export const EGON_ICONS: Record<string, IconKey> = Object.fromEntries(
  Object.values(ICONS).flatMap((icon) => (icon.egon ? [[icon.egon, icon.key]] : [])),
)

export const isIconKey = (value: string): value is IconKey => Object.hasOwn(ICONS, value)

/** Type MIME utilisé pour le drag & drop depuis la palette (`actor:person`, `tool:group`…). */
export const ICON_DRAG_MIME = 'application/x-dstory-icon'

/** Contenu glissé depuis la palette pour une icône : son type et sa clé. */
export const iconDragData = (kind: ElementKind, icon: IconKey) => `${kind}:${icon}`

export function parseIconDragData(data: string): { kind: ElementKind; icon: IconKey } | null {
  const [kind, icon] = data.split(':')
  if ((kind !== 'actor' && kind !== 'workObject') || !icon || !isIconKey(icon)) return null
  return { kind, icon }
}

/** Outils de contexte de la palette (hors acteurs et objets). */
export type ToolKey = 'tool:group' | 'tool:annotation'
export const TOOLS: { key: ToolKey; Icon: LucideIcon }[] = [
  { key: 'tool:group', Icon: SquareDashed },
  { key: 'tool:annotation', Icon: StickyNote },
]
/** Libellé d'un outil de contexte dans la langue courante. */
export const toolLabel = (key: ToolKey) =>
  i18n.t(key === 'tool:group' ? 'tools.group' : 'tools.annotation')

export const isToolKey = (value: string): value is ToolKey =>
  TOOLS.some((tool) => tool.key === value)
