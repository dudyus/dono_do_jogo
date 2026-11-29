"use client"

import { use, useEffect, useState } from "react"
import { Header } from "@/components/header"
import { MobileNav } from "@/components/mobile-nav"
import { BackButton } from "@/components/back-button"
import { api, ApiError, type AnalisePartida, type HistoricoModelo } from "@/lib/api"
import { formatarDataPartida, formatarHorarioPartida } from "@/lib/utils"

const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 })
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 })

export default function MatchPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params)
  const partidaId = Number(slug)
  const [analise, setAnalise] = useState<AnalisePartida | null>(null)
  const [erro, setErro] = useState("")

  useEffect(() => {
    if (!Number.isSafeInteger(partidaId) || partidaId <= 0) {
      setErro("Partida inválida")
      return
    }
    let ativa = true
    setAnalise(null)
    setErro("")
    api.analisePartida(partidaId)
      .then((dados) => { if (ativa) setAnalise(dados) })
      .catch((err) => {
        if (ativa) setErro(err instanceof ApiError ? err.message : "Falha ao conectar à API")
      })
    return () => { ativa = false }
  }, [partidaId])

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="px-5 sm:px-8 py-8 max-w-4xl mx-auto pb-24">
        <div className="mb-4"><BackButton /></div>
        {erro && <p role="alert" className="text-destructive text-sm">{erro}</p>}
        {!erro && !analise && <p role="status" className="text-muted-foreground text-sm">Carregando análise...</p>}
        {!erro && analise && <Estudo analise={analise} />}
      </main>
      <MobileNav />
    </div>
  )
}

function Estudo({ analise }: { analise: AnalisePartida }) {
  const { partida, historico, gols_esperados: gols, probabilidades } = analise
  const desfechos = [
    ["h2h_casa", `Vitória de ${partida.time_casa}`],
    ["h2h_empate", "Empate"],
    ["h2h_fora", `Vitória de ${partida.time_fora}`],
  ]

  return (
    <div className="space-y-6">
      <section className="bg-card border border-border rounded-lg p-6 text-center">
        <h1 className="text-lg font-semibold">{partida.time_casa} <span className="text-primary">×</span> {partida.time_fora}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{formatarDataPartida(partida.data)} · {formatarHorarioPartida(partida.data)}</p>
      </section>

      <section className="bg-primary/10 border border-primary rounded-lg p-5 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Análise estatística</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Probabilidades e projeções são estimativas geradas por um modelo heurístico. O resultado real é incerto, inclusive para o desfecho com a maior probabilidade estimada.
          </p>
        </div>
        <h3 className="text-sm font-semibold">Probabilidade estimada por desfecho</h3>
        <dl className="grid gap-2 sm:grid-cols-3">
          {desfechos.map(([chave, rotulo]) => (
            <div key={chave} className="bg-card border border-border rounded-md p-3">
              <dt className="text-sm">{rotulo}</dt>
              <dd className="text-lg font-semibold text-primary">{percentual.format(probabilidades[chave])}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm">Gols projetados pelo modelo · Mandante {numero.format(gols.casa)} · Visitante {numero.format(gols.fora)} · Total {numero.format(gols.total)}</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption className="mb-2 text-left font-semibold">Probabilidades estimadas para o total de gols</caption>
            <thead><tr><th scope="col">Linha</th><th scope="col">Acima</th><th scope="col">Abaixo</th></tr></thead>
            <tbody>
              {[1.5, 2.5, 3.5].map((linha) => (
                <tr key={linha} className="border-t border-border">
                  <th scope="row" className="py-2 font-normal">{numero.format(linha)} gols</th>
                  <td>{percentual.format(probabilidades[`gols_over_${linha}`])}</td>
                  <td>{percentual.format(probabilidades[`gols_under_${linha}`])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bg-card border border-border rounded-lg p-5 space-y-4">
        <h2 className="text-lg font-semibold">Histórico usado no modelo</h2>
        <p className="text-sm text-muted-foreground">
          A plataforma importa calendário e placares da Football-Data.org. O modelo usa os placares completos disponíveis na base, considerando o mandante em casa e o visitante fora. Para partidas com data, só entram jogos anteriores.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Amostra titulo={`${partida.time_casa} em casa`} dados={historico.casa} />
          <Amostra titulo={`${partida.time_fora} fora`} dados={historico.fora} />
        </div>
        <h3 className="text-sm font-semibold">Risco e incerteza</h3>
        <p className="text-sm text-muted-foreground">
          O modelo combina a média de gols marcados de cada time com a média de gols sofridos pelo adversário. Amostras pequenas tornam as médias mais sensíveis a placares isolados. Sem histórico, o modelo usa valores de referência ajustados. Lesões, escalações e mudanças recentes de desempenho ficam fora do cálculo.
        </p>
        <p className="text-sm text-muted-foreground">Os placares históricos são dados da base. As projeções são cálculos do modelo e as sessões usam fichas virtuais.</p>
      </section>
    </div>
  )
}

function Amostra({ titulo, dados }: { titulo: string; dados: HistoricoModelo }) {
  return (
    <div className="rounded-md border border-border p-3 text-sm">
      <h3 className="font-semibold">{titulo}</h3>
      <p className="mt-1">{dados.jogos} {dados.jogos === 1 ? "partida" : "partidas"} na amostra</p>
      {dados.media_marcados !== null && dados.media_sofridos !== null ? (
        <p className="text-muted-foreground">
          Gols marcados: {dados.gols_marcados} (média {numero.format(dados.media_marcados)}).
          Gols sofridos: {dados.gols_sofridos} (média {numero.format(dados.media_sofridos)}).
        </p>
      ) : (
        <p className="text-muted-foreground">Sem placares na amostra. A projeção usa valores de referência do modelo.</p>
      )}
    </div>
  )
}

