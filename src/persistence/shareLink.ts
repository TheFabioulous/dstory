import i18n from '../i18n'
import { parseDocument, type DstoryDocument, type ParseResult } from './document'

/**
 * Partage par lien : la story est compressée (deflate) puis encodée en base64url dans le
 * fragment de l'adresse (`#story=…`). Le fragment n'est jamais envoyé au serveur : le contenu
 * reste entre l'expéditeur et le destinataire.
 */
export const SHARE_PARAM = 'story'
const VERSION_PREFIX = '1.'

/** Au-delà, certaines messageries ou outils coupent les liens : mieux vaut l'export en fichier. */
export const LONG_LINK_LENGTH = 8000

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  stream: CompressionStream | DecompressionStream,
) {
  const input = new ReadableStream<Uint8Array<ArrayBuffer>>({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })
  const reader = input.pipeThrough(stream).getReader()
  const chunks: Uint8Array[] = []
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    chunks.push(chunk.value)
  }
  const output = new Uint8Array(chunks.reduce((total, chunk) => total + chunk.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

const toBase64Url = (bytes: Uint8Array) => {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

const fromBase64Url = (text: string) => {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4))
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

/** Story → jeton compact pour l'adresse. */
export async function encodeStory(doc: DstoryDocument): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(doc))
  return VERSION_PREFIX + toBase64Url(await pipe(json, new CompressionStream('deflate-raw')))
}

/** Jeton → story validée (mêmes contrôles et réparations qu'un fichier). */
export async function decodeStory(token: string): Promise<ParseResult> {
  if (!token.startsWith(VERSION_PREFIX)) return { ok: false, error: i18n.t('share.invalidLink') }
  try {
    const bytes = await pipe(
      fromBase64Url(token.slice(VERSION_PREFIX.length)),
      new DecompressionStream('deflate-raw'),
    )
    return parseDocument(JSON.parse(new TextDecoder().decode(bytes)))
  } catch {
    return { ok: false, error: i18n.t('share.invalidLink') }
  }
}

/** Adresse de partage : celle de l'app, avec la story dans le fragment. */
export const shareUrl = (token: string, location: Pick<Location, 'origin' | 'pathname'>) =>
  `${location.origin}${location.pathname}#${SHARE_PARAM}=${token}`

/** Jeton d'une story partagée dans un fragment d'adresse (`#story=…`), sinon `null`. */
export function sharedToken(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  return params.get(SHARE_PARAM)
}
