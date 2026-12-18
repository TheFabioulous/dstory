import { Alert, Button, CopyButton, List, Modal, Stack, Switch, Text, Title } from '@mantine/core'
import { useLocalStorage } from '@mantine/hooks'
import { Check, Copy, Download } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { COLORS } from '../model/colors'
import { ICONS } from '../model/icons'
import {
  storyGlossary,
  storyGroups,
  storyNotes,
  storySteps,
  storyText,
  type GlossaryEntry,
} from '../model/storyText'
import { useImageExport } from '../export/useImageExport'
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
  const groups = useMemo(() => storyGroups(nodes), [nodes])
  const notes = useMemo(() => storyNotes(nodes, edges), [nodes, edges])
  const input = { title, characteristics, steps, glossary, groups, notes }
  // Schéma dans le Markdown : choix retenu pour la prochaine fois.
  const [includeDiagram, setIncludeDiagram] = useLocalStorage({
    key: 'dstory:story-text-diagram',
    defaultValue: true,
    getInitialValueInEffect: false,
  })
  const { renderImage, busy } = useImageExport()
  const [diagramError, setDiagramError] = useState(false)

  /** Markdown téléchargé, avec le schéma en PNG (thème clair) si demandé. */
  const downloadMarkdown = async () => {
    setDiagramError(false)
    let diagram: string | undefined
    if (includeDiagram && nodes.length) {
      const image = await renderImage({
        format: 'png',
        theme: 'light',
        transparent: false,
        caption: false,
      })
      if (image.ok) diagram = image.dataUrl
      else setDiagramError(true)
    }
    downloadText(storyText({ ...input, diagram }, true), `${slugify(title)}.md`, 'text/markdown')
  }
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
          {groups.length > 0 && (
            <Section label={t('storyText.groups')}>
              {groups.map(({ name, members }) => (
                <List.Item key={name}>
                  {members.length ? <Line label={name} text={members.join(', ')} /> : name}
                </List.Item>
              ))}
            </Section>
          )}
          {notes.length > 0 && (
            <Section label={t('storyText.notes')}>
              {notes.map(({ about, text }, index) => (
                <List.Item key={index}>
                  {about.length ? <Line label={about.join(', ')} text={text} /> : text}
                </List.Item>
              ))}
            </Section>
          )}
        </Stack>
      </div>
      {diagramError && (
        <Alert
          color="yellow"
          variant="light"
          withCloseButton
          onClose={() => setDiagramError(false)}
        >
          {t('storyText.diagramFailed')}
        </Alert>
      )}
      <div className="flex items-center justify-end gap-4">
        {nodes.length > 0 && (
          <Switch
            label={t('storyText.includeDiagram')}
            description={t('storyText.includeDiagramHint')}
            checked={includeDiagram}
            onChange={(event) => setIncludeDiagram(event.currentTarget.checked)}
            className="me-auto min-w-0 flex-1"
          />
        )}
        {/* Les boutons gardent leur largeur ; la description de l'interrupteur passe à la ligne. */}
        <div className="flex shrink-0 gap-2">
          <Button
            variant="default"
            leftSection={<Download size={16} />}
            loading={busy}
            onClick={() => void downloadMarkdown()}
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

/** Liste titrée sous le récit (groupes, notes). */
function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-col gap-1">
      <Text size="xs" c="dimmed" className="font-semibold uppercase">
        {label}
      </Text>
      <List
        spacing={2}
        size="sm"
        aria-label={label}
        // Puces (le reset de Tailwind retire les marqueurs de liste).
        className="list-disc ps-5 marker:text-gray-500"
      >
        {children}
      </List>
    </div>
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
