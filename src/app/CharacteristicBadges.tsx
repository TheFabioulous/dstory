import { Badge, Group } from '@mantine/core'
import { useTranslation } from 'react-i18next'
import { FACTOR_BADGE_CLASSES, factorValues, type Characteristics } from '../model/characteristics'

/** Pastilles des facteurs renseignés (« Grossière · As-is · Pure ») ; rien si aucun. */
export function CharacteristicBadges({
  characteristics,
  size = 'sm',
}: {
  characteristics: Characteristics | undefined
  size?: 'xs' | 'sm'
}) {
  const { t } = useTranslation()
  const values = factorValues(characteristics)
  if (values.length === 0) return null
  return (
    <Group gap={4} wrap="nowrap">
      {values.map(([factor, value]) => (
        <Badge
          key={factor}
          size={size}
          variant="outline"
          title={t(`characteristics.${factor}`)}
          // Une couleur vive par facteur, pour reconnaître granularité, moment et pureté.
          className={`shrink-0 normal-case ${FACTOR_BADGE_CLASSES[factor]}`}
        >
          {t(`characteristics.${value}`)}
        </Badge>
      ))}
    </Group>
  )
}
