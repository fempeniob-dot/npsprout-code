import { GlassNav } from './glass-nav'
import { GlassFooter } from './glass-footer'
import { GlassClosingCta } from './glass-closing-cta'

export function GlassPageShell({
  children,
  closingAside,
}: {
  children: React.ReactNode
  closingAside?: React.ReactNode
}) {
  return (
    <div className="relative flex min-h-screen flex-col bg-paper text-ink">
      <GlassNav />
      <main className="flex-1">{children}</main>
      <GlassClosingCta aside={closingAside} />
      <GlassFooter />
    </div>
  )
}
