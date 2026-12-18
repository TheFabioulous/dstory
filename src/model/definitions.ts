/**
 * Définitions du dictionnaire de la story : une par nom d'acteur ou d'objet de travail.
 * Clé = nom sans espaces autour, en minuscules : les copies d'un élément partagent la même
 * définition, et elle revient si l'on redonne son nom à un élément.
 */
export type Definitions = Record<string, string>

export const definitionKey = (name: string) => name.trim().toLocaleLowerCase()

/** Définition d'un nom, sinon `undefined`. */
export const definitionOf = (definitions: Definitions | undefined, name: string) =>
  definitions?.[definitionKey(name)] || undefined

/** Nouvelles définitions avec celle de `name` (texte vide : retirée). */
export function withDefinition(definitions: Definitions | undefined, name: string, text: string) {
  const key = definitionKey(name)
  const { [key]: _previous, ...rest } = definitions ?? {}
  const clean = text.trim()
  return key && clean ? { ...rest, [key]: clean } : rest
}
