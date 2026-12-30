import { insecables } from '@/lib/typographie'
import { decouperDilemme } from '@/lib/decouper-dilemme'

/** Le dilemme dans son ordre de lecture : la situation en texte courant, puis la question finale en titre.
 *  Le texte est toujours affiché en entier ; « petit » sert à l'en-tête de la séance. */
export function TitreDilemme({ texte, petit = false }: { texte: string; petit?: boolean }) {
  const { situation, question } = decouperDilemme(insecables(texte.replace(/'/g, '’')))
  const taille = petit ? 'text-[1.25rem]' : question.length > 60 ? 'text-[1.7rem] sm:text-[2.2rem]' : 'text-[2.3rem] sm:text-[3rem]'
  return (
    <>
      {situation && <p className={petit ? 'mb-1' : 'mb-4 text-[1.15rem]'}>{situation}</p>}
      <h1 className={`titre ${taille}`}>{question}</h1>
    </>
  )
}
