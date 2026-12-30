// Langue de l'interface : français par défaut, anglais au choix du visiteur (cookie « langue »).
// Les dilemmes, le dialogue avec Socrate et les plans restent en français : c'est la langue de l'épreuve.
import { insecables } from './typographie'

export type Langue = 'fr' | 'en'
export const COOKIE_LANGUE = 'langue'
export const lireLangue = (v: string | undefined | null): Langue => (v === 'en' ? 'en' : 'fr')
/** t('texte français', 'English text') */
export const tr = (l: Langue) => (fr: string, en: string) => (l === 'en' ? en : insecables(fr))
export type T = ReturnType<typeof tr>
