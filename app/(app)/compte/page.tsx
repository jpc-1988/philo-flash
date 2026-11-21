import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { LogoutButton } from '@/components/LogoutButton'

export const dynamic = 'force-dynamic'

export default async function ComptePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { count } = await supabase.from('sessions').select('*', { count: 'exact', head: true })
  return (
    <div className="flex flex-col gap-6">
      <h1 className="titre text-3xl font-semibold" style={{ color: '#6B1E2E' }}>Compte</h1>
      <div className="rounded-xl p-4" style={{ background: '#EDE6D6' }}>
        <p><b>Email :</b> {user?.email}</p>
        <p><b>Dilemmes explorés :</b> {count ?? 0}</p>
      </div>
      <LogoutButton />
      <Link href="/legal" className="text-sm underline" style={{ color: '#8B5E3C' }}>Mentions légales et confidentialité</Link>
    </div>
  )
}
