"use client"

import type { AnaliseComportamental, ComparacaoRetrospectiva } from "@/lib/api"
import { useState } from "react"
import { ChevronDown, ChevronUp, FileDown } from "lucide-react"
import { RESULTADO_LABEL, RESULTADO_COR } from "@/lib/utils"

interface BetDetail {
  name: string
  odd?: string
  value?: string
  resultado: string
}

interface MultiplaDetail {
  oddTotal: string
  valor: string
  resultado: string
  itens: { name: string; odd: string; resultado: string }[]
}

interface HistoryRowProps {
  onExport: () => void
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
  bets?: BetDetail[]
  multiplas?: MultiplaDetail[]
}

function ResultadoBadge({ resultado }: { resultado: string }) {
  return (
    <span className={`inline-block break-words text-center text-xs font-medium px-1 sm:min-w-[70px] sm:px-3 py-1 rounded ${RESULTADO_COR[resultado] ?? "bg-muted text-muted-foreground"}`}>
      {RESULTADO_LABEL[resultado] ?? resultado}
    </span>
  )
}

export function HistoryRow({ onExport, date, bancaInicial, bancaFinal, meta, stopLoss, unidade, status, resultadoFinal, motivoEncerramento, analiseComportamental, comparacao, bets, multiplas }: HistoryRowProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  return (
    <div className="border-b border-border">
      <div className="grid grid-cols-2 gap-2 py-4 px-4 items-center text-sm sm:grid-cols-7 sm:gap-0">
        <span className="break-words text-foreground"><small className="block text-muted-foreground sm:hidden">Data</small>{date}</span>
        <span className="break-words text-foreground"><small className="block text-muted-foreground sm:hidden">Saldo inicial</small>{bancaInicial}</span>
        <span className="break-words text-foreground"><small className="block text-muted-foreground sm:hidden">Saldo final</small>{bancaFinal}</span>
        <span className="break-words text-foreground"><small className="block text-muted-foreground sm:hidden">Meta</small>{meta}</span>
        <span className="break-words text-foreground"><small className="block text-muted-foreground sm:hidden">Limite</small>{stopLoss}</span>
        <span className="text-yellow-300">
          {status}
          <small className="block break-words text-muted-foreground">
            {motivoEncerramento?.toLowerCase().replaceAll("_", " ") ?? (resultadoFinal === "Fechada" ? "Sessão encerrada" : "Encerramento por limite da sessão")}
          </small>
        </span>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          aria-expanded={isExpanded}
          aria-label="Detalhes da sessão"
          className="flex items-center gap-2 justify-start sm:justify-center text-primary hover:text-primary/80 transition-colors"
        >
          <span className="text-xs sm:hidden">Detalhes</span>
          {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 space-y-3">
          <div className="flex justify-end">
            <button type="button" onClick={onExport} className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm text-primary hover:bg-muted">
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Exportar PDF da sessão
            </button>
          </div>
          {comparacao && <ComparacaoSessao dados={comparacao} />}
          {analiseComportamental && <ComportamentosObservados dados={analiseComportamental} />}
          <div className="bg-card border border-border rounded-lg p-4">
            <p className="mb-3 text-xs text-muted-foreground">
              {unidade === "FICHAS" ? "Fichas virtuais sem valor monetário." : "Registro monetário legado; valores preservados e não convertidos em fichas."}
            </p>
            {(!bets || bets.length === 0) && (!multiplas || multiplas.length === 0) ? (
              <p className="text-sm text-muted-foreground">Nenhuma simulação registrada.</p>
            ) : (
              <>
                {bets && bets.length > 0 && (
                  <div className={multiplas && multiplas.length > 0 ? "mb-4" : ""}>
                    <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.65fr)_minmax(0,0.7fr)_minmax(0,1fr)] gap-1 sm:grid-cols-4 sm:gap-4 mb-3">
                      <span className="text-xs text-primary">Seleção simulada</span>
                      <span className="text-xs text-primary">ODD</span>
                      <span className="text-xs text-primary">Valor</span>
                      <span className="text-xs text-primary">Resultado</span>
                    </div>

                    {bets.map((bet, index) => (
                      <div key={index} className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.65fr)_minmax(0,0.7fr)_minmax(0,1fr)] gap-1 sm:grid-cols-4 sm:gap-4 items-center mb-2">
                        <div className="bg-muted break-words rounded px-1 sm:px-3 py-2 text-xs sm:text-sm text-foreground">
                          {bet.name}
                        </div>
                        <div className="bg-muted break-words rounded px-1 sm:px-3 py-2 text-xs sm:text-sm text-foreground text-center">
                          {bet.odd ?? "-"}
                        </div>
                        <div className="bg-muted break-words rounded px-1 sm:px-3 py-2 text-xs sm:text-sm text-foreground text-center">
                          {bet.value ?? "-"}
                        </div>
                        <div className="flex justify-start">
                          <ResultadoBadge resultado={bet.resultado} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {multiplas && multiplas.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-xs text-primary">Múltiplas</p>
                    {multiplas.map((m, index) => (
                      <div key={index} className="border border-border rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-start gap-4">
                          <span className="text-xs text-muted-foreground">
                            Odd {m.oddTotal} · Valor {m.valor}
                          </span>
                          <ResultadoBadge resultado={m.resultado} />
                        </div>
                        <div className="space-y-1.5">
                          {m.itens.map((item, i) => (
                            <div key={i} className="flex items-center gap-4 text-sm">
                              <span className="flex-1 px-3 py-1.5 bg-muted rounded text-foreground">{item.name}</span>
                              <span className="w-16 text-center px-2 py-1.5 bg-muted rounded text-foreground">{item.odd}</span>
                              <ResultadoBadge resultado={item.resultado} />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const fichas = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 })

function ComparacaoSessao({ dados }: { dados: ComparacaoRetrospectiva }) {
  const medidas = [
    ["Resultado líquido da sessão", dados.resultado_liquido_sessao],
    ["Resultado observado nas simulações comparáveis", dados.resultado_observado_elegivel],
    ["Resultado esperado nas mesmas simulações", dados.resultado_esperado_elegivel],
    ["Diferença entre observado e esperado", dados.diferenca_observado_esperado],
  ] as const

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 text-sm">
      <h3 className="font-semibold">Comparação retrospectiva</h3>
      <dl className="grid gap-3 sm:grid-cols-2">
        {medidas.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt className="text-muted-foreground">{rotulo}</dt>
            <dd>{valor == null ? "Indisponível" : `${fichas.format(Number(valor))} fichas`}</dd>
          </div>
        ))}
        <div><dt className="text-muted-foreground">Simulações com expectativa calculável</dt><dd>{dados.simulacoes_calculaveis}</dd></div>
        <div><dt className="text-muted-foreground">Simulações sem dados suficientes</dt><dd>{dados.simulacoes_sem_dados}</dd></div>
        <div><dt className="text-muted-foreground">Cobertura das estimativas</dt><dd>{dados.cobertura == null ? "Indisponível" : percentual.format(Number(dados.cobertura))}</dd></div>
      </dl>
      <p className="text-muted-foreground">A cobertura considera apenas simulações liquidadas com ganho ou perda. A diferença usa o mesmo conjunto de simulações no observado e no esperado.</p>
    </section>
  )
}

function ComportamentosObservados({ dados }: { dados: AnaliseComportamental }) {
  const indicadores = [
    ["Aumentos após perdas confirmadas", dados.aumentos_apos_perdas],
    ["Maior exposição individual", dados.maior_exposicao_individual == null ? null : percentual.format(Number(dados.maior_exposicao_individual))],
    ["Exposição individual média", dados.exposicao_media == null ? null : percentual.format(Number(dados.exposicao_media))],
    ["Maior sequência de perdas", dados.maior_sequencia_perdas],
    ["Maior exposição simultânea", dados.maior_exposicao_simultanea == null ? null : `${fichas.format(Number(dados.maior_exposicao_simultanea))} fichas`],
  ]

  return (
    <section className="space-y-3 rounded-lg border border-border bg-card p-4 text-sm">
      <h3 className="font-semibold">Comportamentos observados na sessão</h3>
      <dl className="grid gap-3 sm:grid-cols-2">
        {indicadores.map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt className="text-muted-foreground">{rotulo}</dt>
            <dd>{valor ?? "Indisponível"}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted-foreground">Os indicadores descrevem o histórico da sessão. Dados ausentes ou ambíguos deixam os indicadores afetados indisponíveis.</p>
      {dados.observacoes.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
          {dados.observacoes.map((texto) => <li key={texto}>{texto}</li>)}
        </ul>
      )}
    </section>
  )
}
