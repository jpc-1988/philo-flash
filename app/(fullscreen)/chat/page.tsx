'use client'
import { Suspense, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dilemmes from '@/data/dilemmes.json'
import { Seance } from '@/components/Seance'

function Chat() {
  const router = useRouter()
  const id = Number(useSearchParams().get('id'))
  const dilemme = (dilemmes as { id: number; notion: string; texte: string }[]).find(d => d.id === id)
  useEffect(() => { if (!dilemme) router.replace('/') }, [dilemme, router])
  return dilemme ? <Seance dilemme={dilemme} /> : null
}

export default function ChatPage() { return <Suspense><Chat /></Suspense> }
