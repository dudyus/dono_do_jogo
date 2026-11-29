import { Header } from "@/components/header"
import { MatchList } from "@/components/match-list"
import { MobileNav } from "@/components/mobile-nav"

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="max-w-4xl mx-auto px-4 py-6 sm:px-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Simulação esportiva</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Estude probabilidades, explore a incerteza dos resultados e reflita sobre decisões de risco com fichas virtuais.
          </p>
          <h2 className="mt-6 text-sm font-semibold text-foreground">Partidas disponíveis para estudo</h2>
        </div>
        
        <MatchList />
      </main>

      <MobileNav />
    </div>
  )
}
