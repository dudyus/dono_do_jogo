"use client"

import { useEffect, useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { FileDown } from "lucide-react"
import { Header } from "@/components/header"
import { MobileNav } from "@/components/mobile-nav"
import { BackButton } from "@/components/back-button"
import { HistoryTable, type HistoryItem } from "@/components/history-table"
import { chaveDataPartida, formatarDataPartida, rotuloSelecaoSimulada } from "@/lib/utils"
import { getUsuario, getUsuarioId } from "@/lib/auth"
import { api, ApiError } from "@/lib/api"
import { gerarRelatorioMensalPdf, type BancaHistorico } from "@/lib/relatorio-pdf"

const ITENS_POR_PAGINA = 10

const MESES = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"]

function saldoLabel(v: number | null, unidade: "FICHAS" | "LEGADO_MONETARIO") {
  const valor = (v ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 })
  return unidade === "FICHAS" ? `${valor} fichas` : `${valor} · legado não convertido`
}

function mesAnoChave(iso: string | null): string {
  const chave = chaveDataPartida(iso)
  return /^\d{4}-\d{2}-\d{2}$/.test(chave) ? chave.slice(0, 7) : "sem-data"
}

function mesAnoLabel(chave: string): string {
  if (chave === "sem-data") return "Sem data"
  const [ano, mes] = chave.split("-")
  return `${MESES[parseInt(mes) - 1]} ${ano}`
}

interface ItemFull extends HistoryItem {
  mesAno: string
}

interface BancaRaw extends BancaHistorico {
  mesAno: string
}

export default function HistoricoPage() {
  const router = useRouter()
  const [bancasRaw, setBancasRaw] = useState<BancaRaw[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState("")
  const [mesFiltro, setMesFiltro] = useState<string>("todos")
  const [pagina, setPagina] = useState(1)

  useEffect(() => {
    const uid = getUsuarioId()
    if (!uid) {
      router.push("/login")
      return
    }
    api
      .historicoBancas(uid)
      .then((res) => {
        setBancasRaw(
          res.historico.map((b) => ({
            ...b,
            mesAno: mesAnoChave(b.data_fechamento ?? b.data_criacao),
          }))
        )
      })
      .catch((err) =>
        setErro(err instanceof ApiError ? err.message : "Falha ao conectar à API")
      )
      .finally(() => setCarregando(false))
  }, [router])

  const todos = useMemo<ItemFull[]>(
    () =>
      bancasRaw.map((b) => ({
        id: b.id,
        date: formatarDataPartida(b.data_fechamento ?? b.data_criacao) || "-",
        bancaInicial: saldoLabel(b.saldo_inicial, b.unidade_saldo),
        bancaFinal: saldoLabel(b.saldo_atual, b.unidade_saldo),
        meta: saldoLabel(b.meta_diaria, b.unidade_saldo),
        stopLoss: saldoLabel(b.stop_loss, b.unidade_saldo),
        unidade: b.unidade_saldo,
        status: "FECHADA",
        resultadoFinal: b.resultado_final,
        motivoEncerramento: b.motivo_encerramento,
        analiseComportamental: b.analise_comportamental,
        comparacao: b.comparacao_retrospectiva ?? null,
        bets: b.apostas.map((a) => ({
          name: rotuloSelecaoSimulada(a.tipo_aposta, a.partida_id),
          odd: a.odd != null ? a.odd.toFixed(2).replace(".", ",") : undefined,
          value: a.valor != null ? a.valor.toFixed(2) : undefined,
          resultado: a.resultado,
        })),
        multiplas: b.multiplas.map((m) => ({
          oddTotal: m.odd_total.toFixed(2),
          valor: m.valor.toFixed(2),
          resultado: m.resultado,
          itens: m.itens.map((item) => ({
            name: rotuloSelecaoSimulada(item.tipo_aposta, item.partida_id),
            odd: item.odd.toFixed(2),
            resultado: item.resultado,
          })),
        })),
        mesAno: b.mesAno,
      })),
    [bancasRaw]
  )

  const mesesDisponiveis = useMemo(() => {
    const set = new Set(bancasRaw.map((b) => b.mesAno))
    return Array.from(set).sort((a, b) => b.localeCompare(a))
  }, [bancasRaw])

  const itensFiltrados = useMemo(() => {
    if (mesFiltro === "todos") return todos
    return todos.filter((i) => i.mesAno === mesFiltro)
  }, [todos, mesFiltro])

  const bancasFiltradasRaw = useMemo(() => {
    if (mesFiltro === "todos") return bancasRaw
    return bancasRaw.filter((b) => b.mesAno === mesFiltro)
  }, [bancasRaw, mesFiltro])

  const gerarPdf = (sessaoId?: number) => {
    const usuario = getUsuario()
    const bancas = sessaoId == null ? bancasFiltradasRaw : bancasRaw.filter((b) => b.id === sessaoId)
    if (!usuario || bancas.length === 0) return
    gerarRelatorioMensalPdf({
      usuarioNome: usuario.nome,
      periodoLabel: sessaoId == null && mesFiltro === "todos" ? "Todos os períodos"
        : mesAnoLabel(sessaoId == null ? mesFiltro : bancas[0].mesAno),
      bancas,
      sessaoIndividual: sessaoId != null,
    })
  }

  const totalPaginas = Math.max(1, Math.ceil(itensFiltrados.length / ITENS_POR_PAGINA))
  const itensPagina = itensFiltrados.slice(
    (pagina - 1) * ITENS_POR_PAGINA,
    pagina * ITENS_POR_PAGINA
  )

  const mudarFiltro = (mes: string) => {
    setMesFiltro(mes)
    setPagina(1)
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="px-4 py-6 pb-8 sm:px-8">
        <BackButton />

        <div className="max-w-4xl mx-auto mt-4">
          {erro && <p className="text-sm text-destructive mb-4">{erro}</p>}
          {carregando ? (
            <p className="text-muted-foreground text-sm">Carregando...</p>
          ) : (
            <>
              {mesesDisponiveis.length > 0 && (
                <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-muted-foreground mr-1">Mês:</span>
                    <button
                      onClick={() => mudarFiltro("todos")}
                      className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                        mesFiltro === "todos"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      Todos
                    </button>
                    {mesesDisponiveis.map((m) => (
                      <button
                        key={m}
                        onClick={() => mudarFiltro(m)}
                        className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                          mesFiltro === m
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {mesAnoLabel(m)}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => gerarPdf()}
                    disabled={bancasFiltradasRaw.length === 0}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-40"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Gerar PDF
                  </button>
                </div>
              )}

              <HistoryTable items={itensPagina} onExport={gerarPdf} />

              {totalPaginas > 1 && (
                <div className="flex items-center justify-center gap-2 mt-4">
                  <button
                    onClick={() => setPagina((p) => Math.max(1, p - 1))}
                    disabled={pagina === 1}
                    className="px-3 py-1.5 rounded-md text-sm font-medium bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                  >
                    ← Anterior
                  </button>
                  {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPagina(p)}
                      className={`w-8 h-8 rounded-md text-sm font-medium transition-colors ${
                        p === pagina
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                    disabled={pagina === totalPaginas}
                    className="px-3 py-1.5 rounded-md text-sm font-medium bg-muted text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors"
                  >
                    Próxima →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <MobileNav />
    </div>
  )
}
