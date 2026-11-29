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
  label: string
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
  person: { key: 'person', label: 'Personne', Icon: User, egon: 'Person' },
  group: { key: 'group', label: 'Groupe', Icon: Users, egon: 'Group' },
  system: { key: 'system', label: 'Système', Icon: Monitor, egon: 'System' },
  otherActor: { key: 'otherActor', label: 'Autre acteur', Icon: CircleUserRound },
  document: { key: 'document', label: 'Document', Icon: FileText, egon: 'Document' },
  mail: { key: 'mail', label: 'Email', Icon: Mail, egon: 'Email' },
  conversation: {
    key: 'conversation',
    label: 'Conversation',
    Icon: MessageSquare,
    egon: 'Conversation',
  },
  calendar: { key: 'calendar', label: 'Rendez-vous', Icon: Calendar, egon: 'Calendar' },
  database: { key: 'database', label: 'Données', Icon: Database },
  folder: { key: 'folder', label: 'Dossier', Icon: Folder, egon: 'Folder' },
  call: { key: 'call', label: 'Appel', Icon: Phone, egon: 'Call' },
  info: { key: 'info', label: 'Info', Icon: Info, egon: 'Info' },
  otherObject: { key: 'otherObject', label: 'Autre objet', Icon: Box },
}

const CATALOG_ICONS = Object.fromEntries(
  Object.entries(EGON_CATALOG).map(([key, icon]) => [key, { key, ...icon }]),
) as Record<EgonCatalogKey, IconDefinition>

/** Registre de toutes les icônes : celles d'origine, puis le catalogue repris d'egon. */
export const ICONS: Record<IconKey, IconDefinition> = { ...BASE_ICONS, ...CATALOG_ICONS }

/** Icône de repli par type, pour une icône importée inconnue (absente des jeux d'icônes). */
export const FALLBACK_ICON: Record<ElementKind, IconKey> = {
  actor: 'otherActor',
  workObject: 'otherObject',
}

/** Icônes intégrées d'egon.io (suffixe du type `domainStory:actor…` / `…workObject…`) → dstory. */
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
export const TOOLS: { key: ToolKey; label: string; Icon: LucideIcon }[] = [
  { key: 'tool:group', label: 'Cadre de groupe', Icon: SquareDashed },
  { key: 'tool:annotation', label: 'Annotation', Icon: StickyNote },
]
export const isToolKey = (value: string): value is ToolKey =>
  TOOLS.some((tool) => tool.key === value)
