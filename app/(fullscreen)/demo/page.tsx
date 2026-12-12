import { Seance } from '@/components/Seance'
import { getDilemmeduJour } from '@/lib/getDilemmeduJour'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Démonstration — Philo Flash' }

// Démo sans compte : le dilemme du jour, une séance par visiteur et par jour (plafonds dans lib/chat-server.ts).
export default function DemoPage() { return <Seance dilemme={getDilemmeduJour()} demo /> }
