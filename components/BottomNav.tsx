'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useT } from '@/components/Langue'


export function BottomNav() {
  const pathname = usePathname()
  const t = useT()
  const ITEMS = [
    { href: '/', label: t('Accueil', 'Home') },
    { href: '/archives', label: t('Archives', 'Archive') },
    { href: '/compte', label: t('Compte', 'Account') },
  ]
  return (
    <nav className="fixed bottom-0 inset-x-0 border-t border-[var(--filet)] bg-[var(--papier)]">
      <div className="mx-auto flex max-w-[37rem] justify-between px-6 py-3">
        {ITEMS.map(({ href, label }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href)
          return (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} style={{ color: active ? 'var(--vert)' : 'var(--gris)', textDecoration: active ? 'underline' : 'none', textDecorationThickness: '1.5px', textUnderlineOffset: '.22em' }}>
              {label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
