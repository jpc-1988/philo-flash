'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** Relit la page toutes les 3 secondes, dix fois au plus : l'avis de paiement de Stripe arrive quelques secondes après le retour de l'élève. */
export function Actualiser() {
  const router = useRouter()
  useEffect(() => {
    let n = 0
    const i = setInterval(() => { router.refresh(); if (++n >= 10) clearInterval(i) }, 3000)
    return () => clearInterval(i)
  }, [router])
  return null
}
