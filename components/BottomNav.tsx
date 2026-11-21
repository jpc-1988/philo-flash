'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ITEMS = [
  { href: '/', label: 'Accueil' },
  { href: '/archives', label: 'Archives' },
  { href: '/compte', label: 'Compte' },
]

export function BottomNav() {
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 inset-x-0 border-t border-[#6B1E2E]/15 bg-[#F5F0E8]">
      <div className="mx-auto flex max-w-xl justify-around py-3">
        {ITEMS.map(({ href, label }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link key={href} href={href} className="titre text-lg" style={{ color: active ? '#6B1E2E' : '#8B5E3C', fontWeight: active ? 700 : 500 }}>
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
