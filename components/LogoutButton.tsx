'use client'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useT } from '@/components/Langue'

export function LogoutButton() {
  const router = useRouter()
  const t = useT()
  return (
    <button
      onClick={async () => { await createClient().auth.signOut(); router.push('/login'); router.refresh() }}
      className="lien"
    >{t('Se déconnecter', 'Sign out')}</button>
  )
}
