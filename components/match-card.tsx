import Image from "next/image"
import Link from "next/link"
import { getTeamLogo } from "@/lib/team-logos"
import { formatarHorarioPartida } from "@/lib/utils"

interface MatchCardProps {
  id: number
  homeTeam: string
  awayTeam: string
  data: string | null
}

export function MatchCard({ id, homeTeam, awayTeam, data }: MatchCardProps) {
  return (
    <Link href={`/partida/${id}`} className="block">
      <div className="bg-card border border-border rounded-lg p-3 flex flex-wrap items-center gap-3 sm:flex-nowrap sm:p-4 sm:gap-4 transition-colors cursor-pointer hover:border-primary/50">
        <div className="min-w-0 flex-1 flex flex-col gap-3">
          <TeamRow name={homeTeam} />
          <TeamRow name={awayTeam} />
        </div>

        <div className="flex items-center justify-center min-w-[80px]">
          <span className="text-foreground font-medium text-lg">{formatarHorarioPartida(data)}</span>
        </div>

        <div className="flex w-full items-end justify-end sm:flex-1">
          <span className="bg-primary/20 border border-primary text-primary px-3 py-2 rounded-md text-sm font-medium">
            Analisar partida
          </span>
        </div>
      </div>
    </Link>
  )
}

function TeamRow({ name }: { name: string }) {
  const logo = getTeamLogo(name)
  const sigla = name.split(" ").map((p) => p[0]).join("").slice(0, 3).toUpperCase()
  return (
    <div className="flex items-center gap-3">
      {logo ? (
        <div className="w-6 h-6 relative flex-shrink-0">
          <Image src={logo} alt={name} fill className="object-contain" />
        </div>
      ) : (
        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center text-[9px] font-bold text-muted-foreground flex-shrink-0">
          {sigla}
        </div>
      )}
      <span className="text-foreground text-sm font-medium uppercase">{name}</span>
    </div>
  )
}
