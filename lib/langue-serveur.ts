import { cookies } from 'next/headers'
import { COOKIE_LANGUE, lireLangue, tr, type Langue } from './langue'

/** Langue choisie par le visiteur, pour les composants serveur. */
export async function langue(): Promise<Langue> { return lireLangue((await cookies()).get(COOKIE_LANGUE)?.value) }
export async function traduction() { const l = await langue(); return { l, t: tr(l) } }
