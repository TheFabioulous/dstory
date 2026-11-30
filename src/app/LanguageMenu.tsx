import { ActionIcon, Menu, Tooltip } from '@mantine/core'
import { Check, Languages } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { LANGUAGES, currentLanguage } from '../i18n'

/** Choix de la langue de l'interface (retenu dans le navigateur par i18next). */
export function LanguageMenu() {
  const { t, i18n } = useTranslation()
  const current = currentLanguage()

  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <Tooltip label={t('common.language')}>
          <ActionIcon variant="subtle" size="lg" aria-label={t('common.language')}>
            <Languages size={18} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <Menu.Dropdown>
        {LANGUAGES.map(({ code, label }) => (
          <Menu.Item
            key={code}
            lang={code}
            onClick={() => void i18n.changeLanguage(code)}
            rightSection={code === current ? <Check size={14} /> : null}
            aria-current={code === current}
          >
            {label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}
