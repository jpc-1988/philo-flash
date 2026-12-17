'use client'
import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dilemmes from '@/data/dilemmes.json'
import { Seance } from '@/components/Seance'
import { useLangue } from '@/components/Langue'
import { dilemmeAnglais } from '@/lib/socrate4/anglais'

function Chat() {
  const router = useRouter()
  const id = Number(useSearchParams().get('id'))
  const dilemme = (dilemmes as { id: number; notion: string; texte: string }[]).find(d => d.id === id)
  useEffect(() => { if (!dilemme) router.replace('/') }, [dilemme, router])
  // Interface en anglais et dilemme traduit : la séance sera peut-être en anglais (compte invité) ; on attend le serveur pour afficher l'énoncé.
  const anglaisPossible = useLangue() === 'en' && !!dilemme && !!dilemmeAnglais(dilemme.id)
  return dilemme ? <Seance dilemme={dilemme} anglaisPossible={anglaisPossible} /> : null
}

export default function ChatPage() { return <Suspense><Chat /></Suspense> }
