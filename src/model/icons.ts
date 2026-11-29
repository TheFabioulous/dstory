import {
  Calendar,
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
import type { ElementKind, IconKey } from './types'

export type IconDefinition = {
  key: IconKey
  kind: ElementKind
  label: string
  Icon: LucideIcon
}

/** Registre des icônes disponibles dans la palette (l'équivalent de l'« icon set » d'egon). */
export const ICONS: Record<IconKey, IconDefinition> = {
  person: { key: 'person', kind: 'actor', label: 'Personne', Icon: User },
  group: { key: 'group', kind: 'actor', label: 'Groupe', Icon: Users },
  system: { key: 'system', kind: 'actor', label: 'Système', Icon: Monitor },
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
}

export const iconsOfKind = (kind: ElementKind): IconDefinition[] =>
  Object.values(ICONS).filter((icon) => icon.kind === kind)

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
