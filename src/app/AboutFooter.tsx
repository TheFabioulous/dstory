import { Anchor, Modal, NavLink, Stack, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { CodeXml, ExternalLink, Info } from 'lucide-react'
import { Trans, useTranslation } from 'react-i18next'
import { Logo } from './Logo'

const REPOSITORY_URL = 'https://github.com/TheFabioulous/dstory'

/** Lien externe à insérer dans une phrase traduite (le texte vient de la traduction). */
const EXTERNAL = (href: string) => <Anchor href={href} target="_blank" rel="noopener noreferrer" />

/** Bas du menu de gauche : « À propos » (présentation, licence, crédits) et lien vers le code source. */
export function AboutFooter() {
  const [opened, modal] = useDisclosure(false)
  const { t } = useTranslation()

  return (
    <div className="flex flex-col border-t border-gray-200 px-1 py-2 dark:border-gray-700">
      <NavLink
        component="button"
        label={t('about.title')}
        leftSection={<Info size={16} />}
        onClick={modal.open}
        className="rounded-md"
      />
      <NavLink
        component="a"
        href={REPOSITORY_URL}
        target="_blank"
        rel="noopener noreferrer"
        label={t('about.sourceCode')}
        leftSection={<CodeXml size={16} />}
        rightSection={<ExternalLink size={12} />}
        className="rounded-md"
      />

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
