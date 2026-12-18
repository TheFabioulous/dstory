import { Button, CopyButton, List, Modal, Stack, Text, Title } from '@mantine/core'
import { Check, Copy, Download } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { COLORS } from '../model/colors'
import { ICONS } from '../model/icons'
import { storyGlossary, storySteps, storyText, type GlossaryEntry } from '../model/storyText'
import { downloadText, slugify } from '../persistence/storyFile'
import { useDiagramStore } from '../store/diagramStore'
import { useStoryStore } from '../store/storyStore'
import { CharacteristicBadges } from './CharacteristicBadges'
import { DefinitionField } from './DefinitionField'
import { useReadOnly } from './readOnly'
import { useDefinitions } from './useDefinitions'

/**
 * La story racontée en phrases (à droite : à lire, copier ou télécharger en Markdown), avec le
 * dictionnaire de ses acteurs et objets de travail (à gauche).
 */
export function StoryTextModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Modal opened={opened} onClose={onClose} title={t('storyText.title')} centered size="xl">
      {/* Monté à chaque ouverture : le texte reflète l'état actuel de la story. */}
      {opened && <StoryTextContent />}
    </Modal>
  )
}

function StoryTextContent() {
  const { t } = useTranslation()
  const nodes = useDiagramStore((state) => state.nodes)
  const edges = useDiagramStore((state) => state.edges)
  const title = useStoryStore(
    (state) => state.shared?.document.title ?? state.meta?.title ?? t('defaults.untitled'),
  )
  const characteristics = useStoryStore((state) =>
    state.shared ? state.shared.document.characteristics : state.meta?.characteristics,
  )
  const steps = useMemo(() => storySteps(nodes, edges), [nodes, edges])
  const definitions = useDefinitions()
  const glossary = useMemo(() => storyGlossary(nodes, definitions), [nodes, definitions])
  const input = { title, characteristics, steps, glossary }
  const start = characteristics?.start?.trim()
  const end = characteristics?.end?.trim()

  return (
    <Stack gap="md">
      <div className="grid grid-cols-[minmax(14rem,1fr)_1.4fr] gap-4">
        <section
          aria-label={t('storyText.glossary')}
          className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto rounded-md border border-gray-200 p-4 dark:border-gray-700"
        >
          <Glossary label={t('palette.actors')} entries={glossary.actors} />
          <Glossary label={t('palette.workObjects')} entries={glossary.workObjects} />
          {!glossary.actors.length && !glossary.workObjects.length && (
            <Text size="sm" c="dimmed">
              {t('storyText.glossaryEmpty')}
            </Text>
          )}
        </section>
        <Stack
          gap="xs"
          className="max-h-[60vh] overflow-y-auto rounded-md border border-gray-200 p-4 dark:border-gray-700"
        >
          <Title order={3} className="text-lg">
            {title.trim() || t('defaults.untitled')}
          </Title>
          <CharacteristicBadges characteristics={characteristics} />
          {start && <Line label={t('characteristics.start')} text={start} />}
          {steps.length ? (
            <List
              type="ordered"
              spacing={4}
              aria-label={t('storyText.steps')}
              // Les numéros d'étape (le reset de Tailwind retire les marqueurs de liste).
              className="list-decimal ps-6 text-sm marker:text-gray-500"
            >
              {steps.map(({ step, sentences }) => (
                <List.Item key={step}>{sentences.join(' ')}</List.Item>
              ))}
            </List>
          ) : (
            <Text size="sm" c="dimmed">
              {t('storyText.empty')}
            </Text>
          )}
          {end && <Line label={t('characteristics.end')} text={end} />}
        </Stack>
      </div>
      <div className="flex justify-end gap-2">
        <Button
          variant="default"
          leftSection={<Download size={16} />}
          onClick={() =>
            downloadText(storyText(input, true), `${slugify(title)}.md`, 'text/markdown')
          }
        >
          {t('storyText.download')}
        </Button>
        <CopyButton value={storyText(input, false)}>
          {({ copied, copy }) => (
            <Button
              onClick={copy}
              color={copied ? 'teal' : undefined}
              leftSection={copied ? <Check size={16} /> : <Copy size={16} />}
            >
              {copied ? t('storyText.copied') : t('storyText.copy')}
            </Button>
          )}
        </CopyButton>
      </div>
    </Stack>
  )
}

/** Une section du dictionnaire : chaque nom avec son icône (et sa couleur), et sa définition. */
function Glossary({ label, entries }: { label: string; entries: GlossaryEntry[] }) {
  if (!entries.length) return null
  return (
    <div className="flex flex-col gap-1.5">
      <Text size="xs" c="dimmed" className="font-semibold uppercase">
        {label}
      </Text>
      <ul aria-label={label} className="flex flex-col gap-2">
        {entries.map((entry) => (
          <GlossaryItem key={`${entry.icon}|${entry.name}`} entry={entry} />
        ))}
      </ul>
    </div>
  )
}

/** Un nom du dictionnaire, avec sa définition (un clic dessus la modifie). */
function GlossaryItem({ entry: { name, icon, color, definition } }: { entry: GlossaryEntry }) {
  const readOnly = useReadOnly()
  const { Icon } = ICONS[icon]
  return (
    <li className="flex flex-col gap-0.5 text-sm">
      <div className="flex items-center gap-2">
        <Icon
          size={18}
          aria-hidden
          className={`shrink-0 ${color ? COLORS[color].iconClass : 'text-gray-700 dark:text-gray-200'}`}
        />
        <span className="min-w-0 font-medium break-words">{name}</span>
      </div>
      <div className="ps-[26px]">
        <DefinitionField name={name} definition={definition} editable={!readOnly} pencil />
      </div>
    </li>
  )
}

function Line({ label, text }: { label: string; text: string }) {
  const { t } = useTranslation()
  return (
    <Text size="sm">
      <span className="font-semibold">{t('imageExport.captionLabel', { label })}</span>
      {text}
    </Text>
  )
}
