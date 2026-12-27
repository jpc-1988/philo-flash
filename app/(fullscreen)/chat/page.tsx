import { redirect } from 'next/navigation'
import { Seance } from '@/components/Seance'
import { trouverDilemmeParId } from '@/lib/getDilemmeduJour'
import { langue } from '@/lib/langue-serveur'
import { dilemmeAnglais } from '@/lib/socrate4/anglais'

// Page serveur : le navigateur ne reçoit que le dilemme demandé, pas les cent.
export default async function ChatPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const d = trouverDilemmeParId(Number((await searchParams).id))
  if (!d) redirect('/')
  // Interface en anglais et dilemme traduit : la séance sera peut-être en anglais (compte invité) ; on attend le serveur pour afficher l'énoncé.
  const anglaisPossible = (await langue()) === 'en' && !!dilemmeAnglais(d.id)
  return <Seance dilemme={{ id: d.id, notion: d.notion, texte: d.texte }} anglaisPossible={anglaisPossible} />
}
