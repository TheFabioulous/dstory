import { Text } from '@mantine/core'

/**
 * Tracé du « D » (24×24, centré) : la panse se termine en flèche, comme une activité du
 * diagramme. La pointe est tournée de 30° vers le bas pour ne pas repasser sur la panse.
 * Barre de y = 3,5 à 19,5 (trait compris : 2 à 21) ; la pointe descend jusqu'à 22.
 */
const LOGO_PATHS = ['M6 3.5v16', 'M6 3.5h4a8 8 0 0 1 0 16', 'M11 15.6 10 19.5l3.9 1']

/** « D » fléché, en bleu, au trait. */
export function LogoMark({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 text-blue-600 dark:text-blue-400 ${className}`}
    >
      {LOGO_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}

/**
 * Logo du header : le « D » fléché suivi de « Story », alignés sur la ligne de base.
 * D de 22 px ≈ hauteur des majuscules d’un texte de 24 px (0,705 em en police système). Le flex
 * aligne le bas du SVG sur la ligne de base : on le descend de 3 unités sur 24 (2,75 px) pour y
 * poser la barre du D, la pointe passant à peine dessous.
 */
export function Logo() {
  // -translate-y-px : centre optiquement « D + Story » (majuscules) sur la ligne du header.
  return (
    <div role="img" aria-label="DStory" className="flex -translate-y-px items-baseline select-none">
      <LogoMark className="translate-y-[2.75px]" />
      <Text aria-hidden className="text-[24px] leading-none font-semibold tracking-tight">
        Story
      </Text>
    </div>
  )
}
