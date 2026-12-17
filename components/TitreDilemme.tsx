import { decouperDilemme } from '@/lib/decouper-dilemme'

/** Le dilemme composé comme une page de titre : la question en grand, la situation en texte courant. */
export function TitreDilemme({ texte, petit = false }: { texte: string; petit?: boolean }) {
  const { situation, question } = decouperDilemme(texte.replace(/'/g, '’'))
  const taille = petit ? 'text-[1.25rem]' : question.length > 60 ? 'text-[1.7rem] sm:text-[2.2rem]' : 'text-[2.3rem] sm:text-[3rem]'
  return (
    <>
      <h1 className={`titre ${taille}`}>{question}</h1>
      {situation && !petit && <p className="mt-4">{situation}</p>}
    </>
  )
}
