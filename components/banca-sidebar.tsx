"use client"

import type { Banca } from "@/lib/api"

interface BancaSidebarProps {
  banca: Banca
  onFechar: () => void
}

const STATUS_LABEL = {
  ATIVA: "Ativa",
  ENCERRANDO: "Encerrando",
  FECHADA: "Fechada",
} as const

export function BancaSidebar({ banca, onFechar }: BancaSidebarProps) {
  const emFichas = banca.unidade_saldo === "FICHAS"
  function saldo(v: number | null | undefined) {
    if (v == null) return "Indisponível"
    const valor = v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })
    return emFichas ? `${valor} fichas` : valor
  }
  const performance = banca.resultado_realizado ?? banca.saldo_atual - banca.saldo_referencia
  return (
    <aside className="flex flex-col items-end gap-3">
      <div className="text-right space-y-1">
        <div>
          <span className="text-muted-foreground text-sm">Carteira · disponível </span>
          <span className="text-primary font-semibold text-lg">{saldo(banca.saldo_atual)}</span>
        </div>
        <div className="text-xs text-muted-foreground">Comprometidas: {saldo(banca.saldo_comprometido)}</div>
        <div className="text-xs text-muted-foreground">Total da carteira: {saldo(banca.saldo_total)}</div>
        <div className={`text-xs font-medium ${performance > 0 ? "text-green-500" : performance < 0 ? "text-red-500" : "text-muted-foreground"}`}>
          Resultado da sessão: {performance >= 0 ? "+" : ""}{saldo(performance)}
        </div>
        <div className="text-xs text-muted-foreground">
          Meta {saldo(banca.meta_diaria)} · Limite de perda {saldo(banca.stop_loss)}
        </div>
        <div className="text-xs font-medium text-foreground">Status: {STATUS_LABEL[banca.status]}</div>
        <p className="text-[11px] text-muted-foreground">{emFichas ? "Fichas virtuais sem valor monetário." : "Carteira monetária legada. Valores na unidade original."}</p>
      </div>

      {banca.status === "ATIVA" ? (
        <button
          onClick={onFechar}
          className="px-4 py-2 rounded-md text-sm font-medium bg-destructive text-white"
        >
          Encerrar sessão
        </button>
      ) : banca.status === "ENCERRANDO" ? (
        <p className="max-w-[220px] text-right text-xs text-amber-500">
          Sessão em encerramento. As simulações pendentes ainda podem ser liquidadas ou canceladas.
        </p>
      ) : null}
    </aside>
  )
}
