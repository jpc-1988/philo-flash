import { BottomNav } from '@/components/BottomNav'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto max-w-xl px-5 pb-28 pt-10">{children}</main>
      <BottomNav />
    </>
  )
}
