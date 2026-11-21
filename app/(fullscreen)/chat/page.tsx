'use client'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dilemmes from '@/data/dilemmes.json'
import { cleanForDisplay, extractEtat } from '@/lib/markers'
import { createClient } from '@/lib/supabase/client'
import { PlanView, type Plan } from '@/components/PlanView'

type Msg = { role: 'user' | 'assistant'; content: string }

function Chat() {
  const router = useRouter()
  const id = Number(useSearchParams().get('id'))
  const dilemme = (dilemmes as { id: number; notion: string; texte: string }[]).find(d => d.id === id)

  const [messages, setMessages] = useState<Msg[]>([]) // contenu brut (avec marqueurs)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [planLoading, setPlanLoading] = useState(false)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [error, setError] = useState('')
  const bottom = useRef<HTMLDivElement>(null)

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, plan, planLoading])
  useEffect(() => { if (!dilemme) router.replace('/') }, [dilemme, router])
  if (!dilemme) return null

  async function generatePlan(history: Msg[]) {
    setPlanLoading(true)
    try {
      const res = await fetch('/api/plan', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history, dilemmeId: id }) })
      if (!res.ok) throw new Error(await res.text())
      const p: Plan = await res.json()
      setPlan(p)
      await save(p)
    } catch (e) {
      console.error('[Philo Flash] plan', e)
      setError("Je n'ai pas pu générer ton plan. Réessaie dans un instant.")
    } finally { setPlanLoading(false) }
  }

  async function save(p: Plan) {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    const { data: sessionId, error: e1 } = await supabase.rpc('upsert_session', {
      p_user_id: user.id, p_notion: dilemme!.notion, p_dilemme: dilemme!.texte,
      p_date: new Date().toISOString().split('T')[0],
      p_plan_dissertation: p.plan_dissertation, p_exigence_bac: p.exigence_bac,
      p_pensee_avant: p.pensee_avant, p_pensee_apres: p.pensee_apres,
      p_point_fort: p.point_fort, p_point_a_travailler: p.point_a_travailler,
    })
    if (e1 || !sessionId) { console.error('[Philo Flash] sauvegarde session', e1); return }
    const { error: e2 } = await supabase.from('fiches_philosophes').insert(
      p.fiches_philosophes.map(f => ({ user_id: user.id, session_id: sessionId, notion: dilemme!.notion, dilemme: dilemme!.texte, nom: f.nom, contextualisation: f.contextualisation, these_dans_discussion: f.these_dans_discussion, comment_utiliser: f.comment_utiliser }))
    )
    if (e2) console.error('[Philo Flash] sauvegarde fiches', e2)
  }

  async function send() {
    const text = input.trim()
    if (!text || loading || plan || planLoading) return
    setError(''); setInput('')
    const history: Msg[] = [...messages, { role: 'user', content: text }]
    setMessages([...history, { role: 'assistant', content: '' }])
    setLoading(true)
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: history, dilemmeId: id }) })
      if (!res.ok || !res.body) {
        const t = await res.text()
        throw new Error(t === 'limite_messages' ? 'limite' : t === 'limite_jour' ? 'jour' : t)
      }
      const reader = res.body.getReader(); const dec = new TextDecoder(); let raw = ''
      for (;;) {
        const { done, value } = await reader.read(); if (done) break
        raw += dec.decode(value, { stream: true })
        setMessages([...history, { role: 'assistant', content: raw }])
      }
      const full = [...history, { role: 'assistant', content: raw } as Msg]
      if (extractEtat(raw) === 4) generatePlan(full)
    } catch (e: any) {
      setMessages(history)
      setError(e?.message === 'limite' ? 'Tu as atteint la limite de messages pour ce dilemme.' : e?.message === 'jour' ? "Tu as atteint la limite de messages d'aujourd'hui. Reviens demain !" : 'Une erreur est survenue. Réessaie.')
    } finally { setLoading(false) }
  }

  return (
    <div className="mx-auto flex h-screen max-w-xl flex-col">
      <div className="border-b p-4" style={{ borderColor: 'rgba(107,30,46,.15)', background: '#EDE6D6' }}>
        <p className="titre text-sm uppercase tracking-wide" style={{ color: '#8B5E3C' }}>{dilemme.notion}</p>
        <p className="titre text-xl font-semibold" style={{ color: '#6B1E2E' }}>{dilemme.texte}</p>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        <p className="rounded-2xl p-3 text-center italic" style={{ color: '#8B5E3C' }}>Dis-moi ce qui te vient spontanément à l&apos;esprit quand tu réfléchis à cette question 💭</p>
        {messages.map((m, i) => {
          const t = m.role === 'assistant' ? cleanForDisplay(m.content) : m.content
          if (!t) return null
          return (
            <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
              <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2" style={m.role === 'user' ? { background: '#6B1E2E', color: '#F5F0E8' } : { background: '#EDE6D6' }}>{t}</div>
            </div>
          )
        })}
        {loading && !cleanForDisplay(messages[messages.length - 1]?.content ?? '') && <p className="text-sm" style={{ color: '#8B5E3C' }}>Socrate réfléchit…</p>}
        {planLoading && <p className="text-sm" style={{ color: '#8B5E3C' }}>Socrate prépare ton plan de dissertation et tes fiches… ça prend environ 20 à 30 secondes ⏳</p>}
        {plan && <><PlanView plan={plan} /><button onClick={() => router.push('/')} className="titre w-full rounded-full px-7 py-3 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Terminer</button></>}
        {error && <p className="text-sm" style={{ color: '#6B1E2E' }}>{error}</p>}
        {error && !plan && !planLoading && extractEtat(messages[messages.length - 1]?.content ?? '') === 4 && (
          <button onClick={() => { setError(''); generatePlan(messages) }} className="titre rounded-full px-6 py-2" style={{ background: '#6B1E2E', color: '#F5F0E8' }}>Réessayer</button>
        )}
        <div ref={bottom} />
      </div>
      {!plan && (
        <form onSubmit={e => { e.preventDefault(); send() }} className="flex gap-2 border-t p-3" style={{ borderColor: 'rgba(107,30,46,.15)' }}>
          <textarea value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} rows={2} maxLength={2000} placeholder="Écris ta réponse…" className="flex-1 resize-none rounded-lg border bg-[#EDE6D6] px-3 py-2 outline-none" />
          <button disabled={loading || planLoading} className="titre rounded-full px-5 text-lg" style={{ background: '#6B1E2E', color: '#F5F0E8', opacity: loading ? .6 : 1 }}>Envoyer</button>
        </form>
      )}
    </div>
  )
}

export default function ChatPage() { return <Suspense><Chat /></Suspense> }
