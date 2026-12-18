import { ActionIcon, Anchor, Modal, Stack, Text, Tooltip } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { CodeXml, Info } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Logo } from './Logo'

const REPOSITORY_URL = 'https://github.com/TheFabioulous/dstory'

/** Lien externe à insérer dans une phrase traduite (le texte vient de la traduction). */
const EXTERNAL = (href: string) => <Anchor href={href} target="_blank" rel="noopener noreferrer" />

/**
 * Bas du menu de gauche, en icônes avec infobulle : « À propos » (présentation, licence, crédits)
 * et lien vers le code source.
 */
export function AboutFooter() {
  const [opened, modal] = useDisclosure(false)
  const { t } = useTranslation()

  return (
    <div className="flex items-center gap-1 border-t border-gray-200 px-2 py-2 dark:border-gray-700">
      <Tooltip label={t('about.title')} position="top">
        <ActionIcon variant="subtle" size="lg" aria-label={t('about.title')} onClick={modal.open}>
          <Info size={18} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t('about.sourceCode')} position="top">
        <ActionIcon
          component="a"
          href={REPOSITORY_URL}
          target="_blank"
          rel="noopener noreferrer"
          variant="subtle"
          size="lg"
          aria-label={t('about.sourceCode')}
        >
          <CodeXml size={18} />
        </ActionIcon>
      </Tooltip>

      <Modal opened={opened} onClose={modal.close} title={<Logo />} centered>
        <Stack gap="sm">
          <Text size="sm">
            <Trans i18nKey="about.intro" components={{ em: <em /> }} />
          </Text>
          <Text size="sm">
            <Trans
              i18nKey="about.credits"
              components={{
                egon: EXTERNAL('https://egon.io'),
                lucide: EXTERNAL('https://lucide.dev'),
              }}
            />
          </Text>
          <Text size="sm">
            <Trans
              i18nKey="about.license"
              components={{
                license: EXTERNAL(`${REPOSITORY_URL}/blob/main/LICENSE`),
                repo: EXTERNAL(REPOSITORY_URL),
              }}
            />
          </Text>
        </Stack>
      </Modal>
    </div>
  )
}
