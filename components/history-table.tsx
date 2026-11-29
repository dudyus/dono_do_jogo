import type { AnaliseComportamental, ComparacaoRetrospectiva } from "@/lib/api"
import { HistoryRow } from "@/components/history-row"

export interface HistoryItem {
  id: number
  date: string
  bancaInicial: string
  bancaFinal: string
  meta: string
  stopLoss: string
  unidade: "FICHAS" | "LEGADO_MONETARIO"
  status: "FECHADA"
  resultadoFinal: string
  motivoEncerramento: string | null
  analiseComportamental?: AnaliseComportamental | null
  comparacao: ComparacaoRetrospectiva | null
  bets: { name: string; odd?: string; value?: string; resultado: string }[]
  multiplas: {
    oddTotal: string
    valor: string
    resultado: string
    itens: { name: string; odd: string; resultado: string }[]
  }[]
}

export function HistoryTable({ items, onExport }: { items: HistoryItem[]; onExport: (id: number) => void }) {
  if (items.length === 0) {
    return (
      <div className="bg-card border border-border rounded-lg p-8 text-center text-muted-foreground text-sm">
        Nenhuma carteira encerrada ainda.
      </div>
    )
  }

  return (
    <div className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="hidden sm:grid grid-cols-7 py-3 px-4 border-b border-border text-xs uppercase font-light text-muted-foreground">
        <span>Data</span>
        <span>Saldo Inicial</span>
        <span>Saldo Final</span>
        <span>Meta</span>
        <span>Limite de perda</span>
        <span>Status</span>
        <span className="text-center">Detalhes</span>
      </div>

      {items.map((item) => (
        <HistoryRow
          key={item.id}
          onExport={() => onExport(item.id)}
          date={item.date}
          bancaInicial={item.bancaInicial}
          bancaFinal={item.bancaFinal}
          meta={item.meta}
          stopLoss={item.stopLoss}
          unidade={item.unidade}
          status={item.status}
          resultadoFinal={item.resultadoFinal}
          motivoEncerramento={item.motivoEncerramento}
          analiseComportamental={item.analiseComportamental}
          comparacao={item.comparacao}
          bets={item.bets}
          multiplas={item.multiplas}
        />
      ))}
    </div>
  )
}
