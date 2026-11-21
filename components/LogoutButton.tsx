'use client'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function LogoutButton() {
  const router = useRouter()
  return (
    <button
      onClick={async () => { await createClient().auth.signOut(); router.push('/login'); router.refresh() }}
      className="titre rounded-lg border px-6 py-3 text-lg" style={{ borderColor: 'rgba(107,30,46,.25)', color: '#6B1E2E' }}
    >Se déconnecter</button>
  )
}
