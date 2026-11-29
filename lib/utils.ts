import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const FUSO_PARTIDAS = "America/Sao_Paulo"

function paraDataUtc(iso: string): Date {
  const temFuso = /Z$|[+-]\d{2}:\d{2}$/.test(iso)
  return new Date(temFuso ? iso : `${iso}Z`)
}

export function formatarHorarioPartida(iso: string | null): string {
  if (!iso) return "--:--"
  return paraDataUtc(iso).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: FUSO_PARTIDAS,
  })
}

export function formatarDataPartida(iso: string | null): string {
  if (!iso) return ""
  return paraDataUtc(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    timeZone: FUSO_PARTIDAS,
  })
}

export function chaveDataPartida(iso: string | null): string {
  if (!iso) return "sem-data"
  return paraDataUtc(iso).toLocaleDateString("en-CA", { timeZone: FUSO_PARTIDAS })
}

export const RESULTADO_LABEL: Record<string, string> = {
  PENDENTE: "Em andamento",
  GANHA: "Ganho",
  PERDIDA: "Perda",
  CANCELADA: "Cancelada",
}

export const RESULTADO_COR: Record<string, string> = {
  PENDENTE: "bg-yellow-500/15 text-yellow-300",
  GANHA: "bg-green-500/15 text-green-500",
  PERDIDA: "bg-red-500/15 text-red-500",
  CANCELADA: "bg-muted text-muted-foreground",
}

export const DESFECHOS_MODELO = [
  ["h2h_casa", "Vitória do mandante"],
  ["h2h_empate", "Empate"],
  ["h2h_fora", "Vitória do visitante"],
  ...[1.5, 2.5, 3.5].flatMap((linha) => [
    [`gols_over_${linha}`, `Acima de ${linha.toLocaleString("pt-BR")} gols`],
    [`gols_under_${linha}`, `Abaixo de ${linha.toLocaleString("pt-BR")} gols`],
  ]),
]

export function rotuloSelecaoSimulada(tipo: string, partidaId?: number | null) {
  if (partidaId == null) return tipo
  const rotulo = DESFECHOS_MODELO.find(([codigo]) => codigo === tipo)?.[1]
  return rotulo ? `${rotulo} · partida #${partidaId}` : tipo
}
