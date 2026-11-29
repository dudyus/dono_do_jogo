"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Plus, Trash2, X } from "lucide-react"
import { Header } from "@/components/header"
import { BackButton } from "@/components/back-button"
import { MobileNav } from "@/components/mobile-nav"
import { BancaSidebar } from "@/components/banca-sidebar"
import { CriarBancaScreen } from "@/components/criar-banca-screen"
import { ResultDropdown, type ResultType } from "@/components/result-dropdown"
import { getUsuarioId } from "@/lib/auth"
import { api, ApiError, type Aposta, type ApostaMultipla, type Banca, type PartidaProxima } from "@/lib/api"
import { DESFECHOS_MODELO, rotuloSelecaoSimulada, RESULTADO_LABEL, RESULTADO_COR } from "@/lib/utils"

const RESULT_TO_API = {
  "em-andamento": "PENDENTE",
  green: "GANHA",
  red: "PERDIDA",
} as const

function apiToResult(r: Aposta["resultado"]): ResultType {
  if (r === "GANHA") return "green"
  if (r === "PERDIDA") return "red"
  return "em-andamento"
}

function motivoLabel(motivo: Banca["motivo_encerramento"]) {
  switch (motivo) {
    case "META_ATINGIDA": return "meta de ganho atingida"
    case "LIMITE_PERDA": return "limite de perda atingido"
    case "SALDO_ESGOTADO": return "saldo de fichas esgotado"
    case "LIMITE_PERDA_E_SALDO_ESGOTADO": return "limite de perda atingido e saldo de fichas esgotado"
    case "MANUAL": return "encerramento manual"
    default: return "encerramento concluído"
  }
}

export default function BancaPage() {
  const router = useRouter()
  const [usuarioId, setUsuarioId] = useState<number | null>(null)
  const [banca, setBanca] = useState<Banca | null>(null)
  const [apostas, setApostas] = useState<Aposta[]>([])
  const [multiplas, setMultiplas] = useState<ApostaMultipla[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState("")

  const [novaAposta, setNovaAposta] = useState({ tipo: "", odd: "", valor: "" })

  const [suportaEstimativa, setSuportaEstimativa] = useState(false)
  const [vincularPartida, setVincularPartida] = useState(false)
  const [partidasEstudo, setPartidasEstudo] = useState<PartidaProxima[] | null>(null)
  const [partidaId, setPartidaId] = useState("")
  const [desfecho, setDesfecho] = useState("")
  const [erroPartidas, setErroPartidas] = useState("")

  async function alternarVinculo(ativar: boolean) {
    setVincularPartida(ativar)
    if (!ativar || partidasEstudo) return
    setErroPartidas("")
    try {
      const resposta = await api.partidasProximas()
      setPartidasEstudo(resposta.partidas)
    } catch {
      setErroPartidas("Falha ao carregar as partidas disponíveis.")
    }
  }

  type ItemRascunho = { tipo: string; odd: string }
  const [novaMultipla, setNovaMultipla] = useState<{ itens: ItemRascunho[]; valor: string }>({
    itens: [{ tipo: "", odd: "" }],
    valor: "",
  })

  const carregarBanca = useCallback(async (uid: number) => {
    setCarregando(true)
    setErro("")
    try {
      const res = await api.bancaAtiva(uid)
      const ativa = res.banca && res.banca.status !== "FECHADA"
      setSuportaEstimativa(res.suporta_estimativa_registro === true)
      setBanca(ativa ? res.banca : null)
      setApostas(ativa ? res.apostas ?? [] : [])
      setMultiplas(ativa ? res.multiplas ?? [] : [])
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao conectar à API")
      setBanca(null)
    } finally {
      setCarregando(false)
    }
  }, [])

  useEffect(() => {
    const uid = getUsuarioId()
    if (!uid) {
      router.push("/login")
      return
    }
    setUsuarioId(uid)
    carregarBanca(uid)
  }, [router, carregarBanca])

  const criarBanca = async (saldo: number, stopLoss: number, meta: number) => {
    if (!usuarioId) return
    try {
      const res = await api.criarBanca({
        usuario_id: usuarioId,
        saldo_inicial: saldo,
        stop_loss: stopLoss,
        meta_diaria: meta,
      })
      setBanca(res.banca)
      setApostas([])
      setMultiplas([])
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao criar carteira")
    }
  }

  const adicionarAposta = async () => {
    if (!usuarioId || !banca) return
    const odd = Number(novaAposta.odd)
    const valor = Number(novaAposta.valor)
    const selecao = vincularPartida ? desfecho : novaAposta.tipo.trim()
    if (!selecao || (vincularPartida && !partidaId)) return alert("Informe a seleção simulada")
    if (!odd || odd <= 1) return alert("Informe uma odd válida")
    if (!valor || valor <= 0) return alert("Informe um valor válido")
    try {
      const res = await api.criarAposta({
        banca_id: banca.id,
        usuario_id: usuarioId,
        partida_id: vincularPartida ? Number(partidaId) : undefined,
        tipo_aposta: selecao,
        odd,
        valor,
      })
      setApostas((prev) => [...prev, res.aposta])
      setBanca(res.banca)
      setNovaAposta({ tipo: "", odd: "", valor: "" })
      setVincularPartida(false)
      setPartidaId("")
      setDesfecho("")
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao registrar a simulação")
    }
  }

  const mudarResultado = async (apostaId: number, value: ResultType) => {
    try {
      const res = await api.resultadoAposta(apostaId, RESULT_TO_API[value])
      setApostas((prev) => prev.map((a) => (a.id === apostaId ? res.aposta : a)))
      setBanca(res.banca)
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao atualizar resultado")
    }
  }

  const cancelarAposta = async (apostaId: number) => {
    try {
      const res = await api.resultadoAposta(apostaId, "CANCELADA")
      setApostas((prev) => prev.map((a) => a.id === apostaId ? res.aposta : a))
      setBanca(res.banca)
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao cancelar a simulação")
    }
  }

  const adicionarItemMultipla = () => {
    setNovaMultipla((prev) => ({ ...prev, itens: [...prev.itens, { tipo: "", odd: "" }] }))
  }

  const removerItemRascunho = (idx: number) => {
    setNovaMultipla((prev) => ({ ...prev, itens: prev.itens.filter((_, i) => i !== idx) }))
  }

  const atualizarItemRascunho = (idx: number, field: "tipo" | "odd", value: string) => {
    setNovaMultipla((prev) => {
      const itens = [...prev.itens]
      itens[idx] = { ...itens[idx], [field]: value }
      return { ...prev, itens }
    })
  }

  const oddAcumulada = novaMultipla.itens.reduce((acc, i) => {
    const o = Number(i.odd)
    return o > 1 ? acc * o : acc
  }, 1)

  const adicionarMultipla = async () => {
    if (!usuarioId || !banca) return
    const valor = Number(novaMultipla.valor)
    if (!valor || valor <= 0) return alert("Informe um valor válido")
    for (const item of novaMultipla.itens) {
      if (!item.tipo.trim()) return alert("Preencha todas as seleções")
      if (!Number(item.odd) || Number(item.odd) <= 1) return alert("Odd inválida em uma das seleções")
    }
    if (novaMultipla.itens.length < 2) return alert("Múltipla requer pelo menos 2 seleções")
    try {
      const res = await api.criarApostaMultipla({
        banca_id: banca.id,
        usuario_id: usuarioId,
        valor,
        itens: novaMultipla.itens.map((i) => ({ tipo_aposta: i.tipo.trim(), odd: Number(i.odd) })),
      })
      setMultiplas((prev) => [...prev, res.multipla])
      setBanca(res.banca)
      setNovaMultipla({ itens: [{ tipo: "", odd: "" }], valor: "" })
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao criar múltipla")
    }
  }

  const removerItemMultipla = async (multiplaId: number, itemId: number) => {
    try {
      const res = await api.removerItemMultipla(multiplaId, itemId)
      setMultiplas((prev) => prev.map((m) => (m.id === multiplaId ? res.multipla : m)))
      setBanca(res.banca)
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao remover seleção")
    }
  }

  const cancelarMultipla = async (multiplaId: number) => {
    try {
      const res = await api.resultadoApostaMultipla(multiplaId, "CANCELADA")
      setMultiplas((prev) => prev.map((m) => (m.id === multiplaId ? res.multipla : m)))
      setBanca(res.banca)
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao cancelar múltipla")
    }
  }

  const mudarResultadoItemMultipla = async (multiplaId: number, itemId: number, value: ResultType) => {
    try {
      const res = await api.resultadoItemMultipla(multiplaId, itemId, RESULT_TO_API[value])
      setMultiplas((prev) => prev.map((m) => (m.id === multiplaId ? res.multipla : m)))
      setBanca(res.banca)
    } catch (err) {
      alert(err instanceof ApiError ? err.message : "Falha ao atualizar resultado da seleção")
    }
  }

  const fecharBanca = async () => {
    if (!banca) return
    try {
      const res = await api.fecharBanca(banca.id)
      setBanca(res.banca)
    } catch (err) {
      setErro(err instanceof ApiError ? err.message : "Falha ao encerrar a sessão")
    }
  }

  if (carregando) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <main className="flex-1 flex items-center justify-center text-muted-foreground">
          Carregando...
        </main>
        <MobileNav />
      </div>
    )
  }

  const emFichas = banca?.unidade_saldo === "FICHAS"
  const unidadeValor = emFichas ? " fichas" : ""

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-1 p-8 pb-8">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <BackButton />
          </div>

          {erro && <p className="text-sm text-destructive mb-4">{erro}</p>}

          {banca?.status === "FECHADA" ? (
            <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-8 text-center">
              <h2 className="text-xl font-semibold text-primary mb-2">Carteira fechada</h2>
              <p className="text-sm text-muted-foreground mb-2">
                Motivo: {motivoLabel(banca.motivo_encerramento)}
              </p>
              <p className="text-xs text-muted-foreground mb-6">{emFichas ? "Fichas virtuais não possuem valor monetário." : "Carteira monetária legada. Valores preservados na unidade original."}</p>
              <button onClick={() => setBanca(null)} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
                Criar nova carteira
              </button>
            </div>
          ) : !banca ? (
            <CriarBancaScreen onCriar={criarBanca} />
          ) : (
            <div className="flex flex-col-reverse items-stretch gap-6 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <p className="text-muted-foreground text-sm mb-6">
                  Carteira criada em{" "}
                  {banca.data_criacao
                    ? new Date(banca.data_criacao).toLocaleDateString("pt-BR")
                    : "-"}
                </p>

                {banca.status === "ENCERRANDO" && (
                  <div className="mb-5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4" role="status">
                    <p className="font-medium text-amber-500">Encerramento obrigatório iniciado</p>
                    <p className="text-sm text-muted-foreground">
                      Motivo: {motivoLabel(banca.motivo_encerramento)}. Não é possível reativar a sessão nem criar outra carteira enquanto as simulações pendentes não forem liquidadas ou canceladas.
                    </p>
                  </div>
                )}

                {banca.status === "ATIVA" && (
                  <div className="space-y-4 mb-15">
                  <div className="bg-muted/20 border border-dashed border-border rounded-lg p-4 space-y-3">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nova simulação simples</p>
                    {suportaEstimativa && emFichas && <label className="flex flex-wrap items-center gap-2 text-sm">
                      <input type="checkbox" checked={vincularPartida} onChange={(e) => void alternarVinculo(e.target.checked)} />
                      Vincular a uma partida
                    </label>}
                    {vincularPartida && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-xs text-primary">
                          Partida
                          <select aria-label="Partida" value={partidaId} onChange={(e) => setPartidaId(e.target.value)}
                            className="mt-1 w-full rounded border border-border bg-card p-2 text-sm text-foreground">
                            <option value="">Selecione uma partida</option>
                            {partidasEstudo?.map((partida) => (
                              <option key={partida.id} value={partida.id}>{partida.time_casa} × {partida.time_fora}</option>
                            ))}
                          </select>
                        </label>
                        <label className="text-xs text-primary">
                          Desfecho simulado
                          <select aria-label="Desfecho simulado" value={desfecho} onChange={(e) => setDesfecho(e.target.value)} disabled={!partidaId}
                            className="mt-1 w-full rounded border border-border bg-card p-2 text-sm text-foreground">
                            <option value="">Selecione um desfecho</option>
                            {DESFECHOS_MODELO.map(([codigo, rotulo]) => <option key={codigo} value={codigo}>{rotulo}</option>)}
                          </select>
                        </label>
                        <p role="status" className="text-xs text-muted-foreground sm:col-span-2">
                          {erroPartidas || (partidasEstudo === null ? "Carregando partidas..." :
                            partidasEstudo.length === 0 ? "Nenhuma partida disponível." :
                              "O modelo registra a estimativa se houver histórico suficiente. A comparação fica disponível após o encerramento.")}
                        </p>
                      </div>
                    )}
                    <div className="flex flex-wrap items-end gap-3">
                      {!vincularPartida && (
                        <div className="min-w-0 basis-full sm:flex-1">
                          <label className="block text-xs text-primary mb-1">Seleção simulada</label>
                          <input
                            value={novaAposta.tipo}
                            onChange={(e) => setNovaAposta({ ...novaAposta, tipo: e.target.value })}
                            placeholder="Ex: Flamengo vence"
                            className="w-full px-3 py-2 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                        </div>
                      )}
                      <div className="w-20">
                        <label className="block text-xs text-primary mb-1">ODD</label>
                        <input
                          type="number"
                          value={novaAposta.odd}
                          onChange={(e) => setNovaAposta({ ...novaAposta, odd: e.target.value })}
                          className="no-spinner w-full px-3 py-2 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <div className="w-20">
                          <label className="block text-xs text-primary mb-1">{emFichas ? "Valor (fichas)" : "Valor (legado)"}</label>
                        <input
                          type="number"
                          value={novaAposta.valor}
                          onChange={(e) => setNovaAposta({ ...novaAposta, valor: e.target.value })}
                          className="no-spinner w-full px-3 py-2 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={adicionarAposta}
                        className="flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium"
                      >
                        <Plus className="w-4 h-4" />
                        Adicionar
                      </button>
                    </div>
                  </div>

                  <div className="bg-muted/20 border border-dashed border-border rounded-lg p-4 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nova simulação múltipla</p>
                    {novaMultipla.itens.map((item, idx) => (
                      <div key={idx} className="flex flex-row items-end gap-2">
                        <div className="min-w-0 flex-1">
                          {idx === 0 && <label className="block text-xs text-primary mb-1">Seleção</label>}
                          <input
                            value={item.tipo}
                            onChange={(e) => atualizarItemRascunho(idx, "tipo", e.target.value)}
                            placeholder={`Seleção ${idx + 1}`}
                            className="w-full px-3 py-2 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        <div className="w-20">
                          {idx === 0 && <label className="block text-xs text-primary mb-1">ODD</label>}
                          <input
                            type="number"
                            value={item.odd}
                            onChange={(e) => atualizarItemRascunho(idx, "odd", e.target.value)}
                            className="no-spinner w-full px-3 py-2 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                          />
                        </div>
                        {novaMultipla.itens.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removerItemRascunho(idx)}
                            className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}

                    <button
                      type="button"
                      onClick={adicionarItemMultipla}
                      className="text-xs text-primary underline"
                    >
                      + Adicionar seleção
                    </button>

                    {novaMultipla.itens.length >= 2 && oddAcumulada > 1 && (
                      <p className="text-xs text-muted-foreground">
                        Odd acumulada: <strong className="text-foreground">{oddAcumulada.toFixed(2)}</strong>
                      </p>
                    )}

                    <div className="flex flex-row items-end gap-3 pt-1">
                      <div className="w-28">
                        <label className="block text-xs text-primary mb-1">{emFichas ? "Valor (fichas)" : "Valor (legado)"}</label>
                        <input
                          type="number"
                          value={novaMultipla.valor}
                          onChange={(e) => setNovaMultipla((prev) => ({ ...prev, valor: e.target.value }))}
                          className="no-spinner w-full px-3 py-2 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={adicionarMultipla}
                        className="flex items-center justify-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium"
                      >
                        <Plus className="w-4 h-4" />
                        Criar Múltipla
                      </button>
                    </div>
                  </div>
                  </div>
                )}

                {apostas.length > 0 && (
                  <div className="space-y-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Simples</p>
                    {apostas.map((aposta) => (
                      <div
                        key={aposta.id}
                        className="bg-muted/30 border border-border rounded-lg p-4 flex flex-wrap items-end gap-3 xl:flex-nowrap xl:gap-4"
                      >
                        <div className="min-w-0 basis-full sm:flex-1">
                          <span className="block text-xs text-primary mb-1">Seleção simulada</span>
                          <div className="px-3 py-2 bg-card border border-border rounded text-sm text-foreground break-words">
                            {rotuloSelecaoSimulada(aposta.tipo_aposta, aposta.partida_id)}
                          </div>
                        </div>
                        <div className="w-20">
                          <span className="block text-xs text-primary mb-1">ODD</span>
                          <div className="px-3 py-2 bg-card border border-border rounded text-sm text-foreground text-center">
                            {aposta.odd?.toFixed(2)}
                          </div>
                        </div>
                        <div className="w-28">
                          <span className="block text-xs text-primary mb-1">Valor</span>
                          <div className="px-3 py-2 bg-card border border-border rounded text-sm text-foreground text-center">
                            {aposta.valor?.toFixed(2)}{unidadeValor}
                          </div>
                        </div>
                        <div>
                          <span className="block text-xs text-primary mb-1">Resultado</span>
                          {aposta.resultado === "PENDENTE" ? (
                            <div className="flex items-center gap-2">
                              <ResultDropdown value="em-andamento" onChange={(v) => mudarResultado(aposta.id, v)} />
                              <button onClick={() => cancelarAposta(aposta.id)} className="text-xs text-muted-foreground underline">Cancelar</button>
                            </div>
                          ) : <span className="text-xs text-muted-foreground">{RESULTADO_LABEL[aposta.resultado]}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {multiplas.length > 0 && (
                  <div className="mt-6 space-y-4">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Múltiplas</p>
                    {multiplas.map((m) => (
                      <div key={m.id} className="bg-muted/30 border border-border rounded-lg p-4 space-y-3">
                        <div className="flex flex-wrap items-center gap-3 justify-between">
                          <div className="flex gap-4 text-sm">
                            <span className="text-muted-foreground">Odd acumulada: <strong className="text-foreground">{m.odd_total.toFixed(2)}</strong></span>
                            <span className="text-muted-foreground">Valor: <strong className="text-foreground">{m.valor.toFixed(2)}{unidadeValor}</strong></span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className={`text-xs font-medium px-2 py-1 rounded ${RESULTADO_COR[m.resultado]}`}>
                              {RESULTADO_LABEL[m.resultado]}
                            </span>
                            {m.resultado === "PENDENTE" && (
                              <button
                                type="button"
                                onClick={() => cancelarMultipla(m.id)}
                                className="text-xs text-muted-foreground hover:text-destructive underline"
                              >
                                Cancelar múltipla
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="space-y-2">
                          {m.itens.map((item) => (
                            <div key={item.id} className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="min-w-0 flex-1 basis-full break-words px-3 py-1.5 sm:basis-auto bg-card border border-border rounded text-foreground">{item.tipo_aposta}</span>
                              <span className="w-16 text-center px-2 py-1.5 bg-card border border-border rounded text-foreground">{item.odd.toFixed(2)}</span>
                              {m.resultado === "PENDENTE" && item.resultado === "PENDENTE" ? (
                                <ResultDropdown value="em-andamento" onChange={(v) => mudarResultadoItemMultipla(m.id, item.id, v)} />
                              ) : <span className="text-xs text-muted-foreground">{RESULTADO_LABEL[item.resultado]}</span>}
                              {m.resultado === "PENDENTE" && (
                                <button
                                  type="button"
                                  onClick={() => removerItemMultipla(m.id, item.id)}
                                  className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                                  title="Remover seleção"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="ml-8">
                <BancaSidebar
                  banca={banca}
                  onFechar={fecharBanca}
                />
              </div>
            </div>
          )}
        </div>
      </main>

      <MobileNav />
    </div>
  )
}
