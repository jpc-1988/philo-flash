'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { OwlLogo } from '@/components/OwlLogo'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'

export default function HomePage() {
  const router = useRouter()
  const [refused, setRefused] = useState(false)

  function start() {
    const d = getDilemmeduJour()
    router.push(`/chat?dilemme=${encodeURIComponent(d.texte)}&notion=${encodeURIComponent(d.notion)}`)
  }

  return (
    <div className="flex flex-col items-center gap-8 text-center">
      <OwlLogo size={72} />
      <h1 className="titre text-4xl font-semibold" style={{ color: '#6B1E2E' }}>Philo Flash</h1>
      {refused ? (
        <>
          <p className="titre text-2xl">Pas de problème, reviens quand tu seras prêt 👋</p>
          <button onClick={start} className="w-full rounded-full px-7 py-4 text-lg titre" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>
            C&apos;est bon, je suis prêt !
          </button>
        </>
      ) : (
        <>
          <p className="titre text-2xl">Prêt pour ton dilemme philosophique quotidien ?</p>
          <div className="flex w-full flex-col gap-3">
            <button onClick={start} className="rounded-full px-7 py-4 text-lg titre" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>
              Oui, allons-y !
            </button>
            <button onClick={() => setRefused(true)} className="rounded-lg border px-7 py-4 text-lg titre" style={{ borderColor: 'rgba(107,30,46,.25)', color: '#6B1E2E' }}>
              Non, pas maintenant
            </button>
          </div>
        </>
      )}
    </div>
  )
}
