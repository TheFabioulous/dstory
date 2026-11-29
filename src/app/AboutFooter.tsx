import { Anchor, Modal, NavLink, Stack, Text } from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { CodeXml, ExternalLink, Info } from 'lucide-react'
import { Logo } from './Logo'

const REPOSITORY_URL = 'https://github.com/TheFabioulous/dstory'

/** Bas du menu de gauche : « À propos » (présentation, licence, crédits) et lien vers le code source. */
export function AboutFooter() {
  const [opened, modal] = useDisclosure(false)

  return (
    <div className="flex flex-col border-t border-gray-200 px-1 py-2 dark:border-gray-700">
      <NavLink
        component="button"
        label="À propos"
        leftSection={<Info size={16} />}
        onClick={modal.open}
        className="rounded-md"
      />
      <NavLink
        component="a"
        href={REPOSITORY_URL}
        target="_blank"
        rel="noopener noreferrer"
        label="Code source"
        leftSection={<CodeXml size={16} />}
        rightSection={<ExternalLink size={12} />}
        className="rounded-md"
      />

      <Modal opened={opened} onClose={modal.close} title={<Logo />} centered>
        <Stack gap="sm">
          <Text size="sm">
            DStory est un outil de modélisation pour le <em>Domain Storytelling</em> : raconter un
            processus métier en phrases illustrées, où un acteur fait une activité sur un objet du
            travail, étape par étape. Il fonctionne entièrement dans le navigateur, sans compte ni
            serveur : vos stories restent dans ce navigateur.
          </Text>
          <Text size="sm">
            Inspiré d’
            <Anchor href="https://egon.io" target="_blank" rel="noopener noreferrer">
              egon.io
            </Anchor>
            , dont il sait importer les fichiers. Icônes{' '}
            <Anchor href="https://lucide.dev" target="_blank" rel="noopener noreferrer">
              Lucide
            </Anchor>
            .
          </Text>
          <Text size="sm">
            Logiciel libre sous licence{' '}
            <Anchor
              href={`${REPOSITORY_URL}/blob/main/LICENSE`}
              target="_blank"
              rel="noopener noreferrer"
            >
              GNU GPL v3.0 ou ultérieure
            </Anchor>
            . Code source, suggestions et signalements :{' '}
            <Anchor href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
              github.com/TheFabioulous/dstory
            </Anchor>
            .
          </Text>
        </Stack>
      </Modal>
    </div>
  )
}
