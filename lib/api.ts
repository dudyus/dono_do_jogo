import { getToken } from "./auth"

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken()
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  })

  if (!res.ok) {
    let detail = `Erro ${res.status}`
    try {
      const body = await res.json()
      detail = body.detail ?? detail
    } catch {}
    throw new ApiError(detail, res.status)
  }

  return res.json() as Promise<T>
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export type ResultadoAposta = "PENDENTE" | "GANHA" | "PERDIDA" | "CANCELADA"

export interface Banca {
  id: number
  usuario_id: number
  saldo_inicial: number
  saldo_atual: number
  saldo_referencia: number
  meta_diaria: number | null
  stop_loss: number | null
  saldo_comprometido: number
  saldo_total: number
  resultado_realizado: number
  unidade_saldo: "FICHAS" | "LEGADO_MONETARIO"
  status: "ATIVA" | "ENCERRANDO" | "FECHADA"
  data_criacao: string | null
  data_fechamento: string | null
  data_encerramento: string | null
  motivo_encerramento: "META_ATINGIDA" | "LIMITE_PERDA" | "SALDO_ESGOTADO" | "LIMITE_PERDA_E_SALDO_ESGOTADO" | "MANUAL" | null
}

export interface AnaliseComportamental {
  aumentos_apos_perdas: number | null
  maior_exposicao_individual: string | null
  exposicao_media: string | null
  maior_sequencia_perdas: number | null
  maior_exposicao_simultanea: string | null
  observacoes: string[]
}

export interface ComparacaoRetrospectiva {
  resultado_liquido_sessao: string
  resultado_observado_elegivel: string | null
  resultado_esperado_elegivel: string | null
  diferenca_observado_esperado: string | null
  simulacoes_calculaveis: number
  simulacoes_sem_dados: number
  cobertura: string | null
}

export interface Aposta {
  id: number
  banca_id: number
  partida_id: number | null
  tipo_aposta: string
  odd: number | null
  valor: number | null
  lucro_prejuizo: number | null
  resultado: ResultadoAposta
  data: string | null
}

export interface ItemApostaMultipla {
  id: number
  multipla_id: number
  partida_id: number | null
  tipo_aposta: string
  odd: number
  resultado: ResultadoAposta
}

export interface ApostaMultipla {
  id: number
  banca_id: number
  usuario_id: number
  valor: number
  odd_total: number
  lucro_prejuizo: number | null
  resultado: ResultadoAposta
  data: string | null
  itens: ItemApostaMultipla[]
}

export interface EstimativaRegistro {
  multiplicador: string
  fichas_comprometidas: string | null
  registrado_em: string
  probabilidade_estimada: string | null
  valor_esperado_liquido: string | null
  motivo_indisponibilidade: string | null
}

type SimulacaoHistorica<T> = T & { estimativa_registro?: EstimativaRegistro | null }

export type BancaHistorico = Banca & {
  resultado_final: string
  apostas_ganhas: number
  apostas_perdidas: number
  comparacao_retrospectiva?: ComparacaoRetrospectiva | null
  analise_comportamental?: AnaliseComportamental | null
  apostas: SimulacaoHistorica<Aposta>[]
  multiplas: (SimulacaoHistorica<Omit<ApostaMultipla, "itens">> & {
    itens: SimulacaoHistorica<ItemApostaMultipla>[]
  })[]
}

export interface BancaFlags {
  atingiu_meta: boolean
  atingiu_stop: boolean
  zerada: boolean
  saldo_disponivel_zerado: boolean
  saldo_comprometido: number
  resultado_realizado: number
  status: Banca["status"]
  motivo_encerramento: Banca["motivo_encerramento"]
}

export interface PartidaProxima {
  id: number
  time_casa: string
  time_fora: string
  data: string | null
  rodada: number | null
  gols_casa: number | null
  gols_fora: number | null
}

export interface HistoricoModelo {
  jogos: number
  gols_marcados: number
  gols_sofridos: number
  media_marcados: number | null
  media_sofridos: number | null
}

export interface AnalisePartida {
  partida: PartidaProxima
  gols_esperados: { casa: number; fora: number; total: number }
  probabilidades: Record<string, number>
  historico: { casa: HistoricoModelo; fora: HistoricoModelo }
}

export interface Usuario {
  id: number
  nome: string
  email: string
  foto_perfil: string | null
  perfil_risco: string | null
}

export interface Alternativa {
  id: number
  texto: string
}

export interface Pergunta {
  id: number
  texto: string
  alternativas: Alternativa[]
}

export interface ResultadoAnamnese {
  anamnese_id: number
  score_total: number
  perfil: string
  usuario: Usuario | null
}

export const api = {
  editarNome: (usuarioId: number, novo_nome: string) =>
    request<Usuario>(`/usuario/${usuarioId}/nome`, {
      method: "PATCH",
      body: JSON.stringify({ novo_nome }),
    }),

  editarEmail: (usuarioId: number, novo_email: string) =>
    request<Usuario>(`/usuario/${usuarioId}/email`, {
      method: "PATCH",
      body: JSON.stringify({ novo_email }),
    }),

  editarFoto: (usuarioId: number, foto_perfil: string) =>
    request<Usuario>(`/usuario/${usuarioId}/foto`, {
      method: "PATCH",
      body: JSON.stringify({ foto_perfil }),
    }),

  alterarSenha: (usuarioId: number, senha_atual: string, nova_senha: string) =>
    request<{ mensagem: string }>(`/usuario/${usuarioId}/senha`, {
      method: "PATCH",
      body: JSON.stringify({ senha_atual, nova_senha }),
    }),

  deletarUsuario: (usuarioId: number) =>
    request<{ mensagem: string }>(`/usuario/${usuarioId}`, { method: "DELETE" }),

  login: (email: string, senha: string) =>
    request<{ sucesso: boolean; mensagem: string; token?: string; usuario?: Usuario }>("/login", {
      method: "POST",
      body: JSON.stringify({ email, senha }),
    }),

  cadastro: (nome: string, email: string, senha: string) =>
    request<{ id: number; nome: string; email: string; token: string; mensagem: string }>("/cadastro", {
      method: "POST",
      body: JSON.stringify({ nome, email, senha }),
    }),

  perguntas: () => request<Pergunta[]>("/perguntas"),

  enviarAnamnese: (usuario_id: number, respostas: { pergunta_id: number; alternativa_id: number }[]) =>
    request<{ mensagem: string; anamnese_id: number }>("/anamnese", {
      method: "POST",
      body: JSON.stringify({ usuario_id, respostas }),
    }),

  resultadoAnamnese: (anamneseId: number) =>
    request<ResultadoAnamnese>(`/anamnese/resultado/${anamneseId}`),

  bancaAtiva: (usuarioId: number) =>
    request<{ banca: Banca | null; suporta_estimativa_registro?: boolean; apostas?: Aposta[]; multiplas?: ApostaMultipla[]; flags?: BancaFlags }>(
      `/banca/ativa/${usuarioId}`
    ),

  criarBanca: (data: {
    usuario_id: number
    saldo_inicial: number
    stop_loss: number
    meta_diaria: number
  }) =>
    request<{ banca: Banca; flags: BancaFlags }>("/banca", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  fecharBanca: (bancaId: number) =>
    request<{ banca: Banca; flags: BancaFlags }>(`/banca/${bancaId}/fechar`, { method: "POST" }),

  historicoBancas: (usuarioId: number) =>
    request<{ historico: BancaHistorico[] }>(`/banca/historico/${usuarioId}`),

  criarAposta: (data: {
    banca_id: number
    usuario_id: number
    partida_id?: number | null
    tipo_aposta: string
    odd: number
    valor: number
  }) =>
    request<{ aposta: Aposta; banca: Banca; flags: BancaFlags }>("/aposta", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  resultadoAposta: (apostaId: number, resultado: ResultadoAposta) =>
    request<{ aposta: Aposta; banca: Banca; flags: BancaFlags }>(
      `/aposta/${apostaId}/resultado`,
      { method: "PATCH", body: JSON.stringify({ resultado }) }
    ),

  criarApostaMultipla: (data: {
    banca_id: number
    usuario_id: number
    valor: number
    itens: { partida_id?: number | null; tipo_aposta: string; odd: number }[]
  }) =>
    request<{ multipla: ApostaMultipla; banca: Banca; flags: BancaFlags }>("/aposta-multipla", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  removerItemMultipla: (multiplaId: number, itemId: number) =>
    request<{ multipla: ApostaMultipla; banca: Banca; flags: BancaFlags }>(
      `/aposta-multipla/${multiplaId}/item/${itemId}`,
      { method: "DELETE" }
    ),

  resultadoApostaMultipla: (multiplaId: number, resultado: ResultadoAposta) =>
    request<{ multipla: ApostaMultipla; banca: Banca; flags: BancaFlags }>(
      `/aposta-multipla/${multiplaId}/resultado`,
      { method: "PATCH", body: JSON.stringify({ resultado }) }
    ),

  resultadoItemMultipla: (multiplaId: number, itemId: number, resultado: ResultadoAposta) =>
    request<{ multipla: ApostaMultipla; banca: Banca; flags: BancaFlags }>(
      `/aposta-multipla/${multiplaId}/item/${itemId}/resultado`,
      { method: "PATCH", body: JSON.stringify({ resultado }) }
    ),

  partidasProximas: (limite = 10) =>
    request<{ partidas: PartidaProxima[] }>(`/partidas/proximas?limite=${limite}`),

  analisePartida: (partidaId: number) =>
    request<AnalisePartida>(`/partidas/${partidaId}/analise`),
}
