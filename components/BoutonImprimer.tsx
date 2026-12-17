'use client'
import { useT } from '@/components/Langue'

/**
 * Imprime (ou enregistre en PDF, par la boîte d'impression du navigateur) une partie de la page seulement :
 * l'élément d'identifiant `cible`, ou à défaut le plus proche ancêtre marqué data-imprimable.
 * Les règles d'impression sont dans app/globals.css (« Impression »).
 */
export function BoutonImprimer({ cible, children }: { cible?: string; children?: React.ReactNode }) {
  const t = useT()
  function imprimer(e: React.MouseEvent<HTMLButtonElement>) {
    const el = cible ? document.getElementById(cible) : e.currentTarget.closest<HTMLElement>('[data-imprimable]')
    if (!el) return
    // Les plans repliés sont dépliés le temps de l'impression, puis remis comme avant.
    const replies = [...el.querySelectorAll<HTMLDetailsElement>('details:not([open])')]
    if (el instanceof HTMLDetailsElement && !el.open) replies.push(el)
    replies.forEach(d => { d.open = true })
    el.classList.add('a-imprimer'); document.body.classList.add('impression-ciblee')
    const fin = () => {
      el.classList.remove('a-imprimer'); document.body.classList.remove('impression-ciblee')
      replies.forEach(d => { d.open = false })
      window.removeEventListener('afterprint', fin)
    }
    window.addEventListener('afterprint', fin)
    window.print()
  }
  return <button type="button" onClick={imprimer} className="lien note non-imprime">{children ?? t('Imprimer ou enregistrer en PDF', 'Print or save as PDF')}</button>
}
