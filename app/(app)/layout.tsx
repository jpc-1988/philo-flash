import { BottomNav } from '@/components/BottomNav'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto max-w-[37rem] px-6 pb-28 pt-8">{children}</main>
      <BottomNav />
    </>
  )
}
