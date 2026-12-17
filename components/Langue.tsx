'use client'
import { createContext, useContext } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { COOKIE_LANGUE, tr, type Langue } from '@/lib/langue'

const Contexte = createContext<Langue>('fr')
export function LangueProvider({ langue, children }: { langue: Langue; children: React.ReactNode }) {
  return <Contexte.Provider value={langue}>{children}</Contexte.Provider>
}
export const useLangue = () => useContext(Contexte)
/** const t = useT() ; t('texte français', 'English text') */
export const useT = () => tr(useContext(Contexte))

/** Lien « English » / « Français », en haut de chaque page. Le choix est gardé un an dans un cookie. */
export function LienLangue() {
  const langue = useLangue()
  const router = useRouter()
  const pathname = usePathname()
  if (pathname.startsWith('/chat')) return null // la séance occupe tout l'écran ; la langue se choisit avant
  const autre: Langue = langue === 'en' ? 'fr' : 'en'
  return (
    <div className="non-imprime mx-auto max-w-[37rem] px-6 pt-3 text-right">
      <button
        lang={autre}
        className="lien note"
        onClick={() => { document.cookie = `${COOKIE_LANGUE}=${autre}; path=/; max-age=31536000; samesite=lax`; router.refresh() }}
      >{autre === 'en' ? 'English' : 'Français'}</button>
    </div>
  )
}
