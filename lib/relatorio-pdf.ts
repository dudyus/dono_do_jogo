import { jsPDF } from "jspdf"
import { autoTable, type UserOptions } from "jspdf-autotable"
import type { BancaHistorico, EstimativaRegistro } from "./api"
import { rotuloSelecaoSimulada } from "./utils"

export type { BancaHistorico } from "./api"

const TEAL: [number, number, number] = [20, 105, 88]
const TEXTO: [number, number, number] = [31, 47, 43]
const MUTED: [number, number, number] = [75, 91, 86]
const MARGEM = 14
const TOPO = 27
const RODAPE = 18
const INDISPONIVEL = "Indisponível"
const decimal = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const percentual = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 })
const dataHora = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" })

const RESULTADOS: Record<string, string> = {
  PENDENTE: "Pendente", GANHA: "Ganho", PERDIDA: "Perda", CANCELADA: "Cancelamento",
}

const ENCERRAMENTOS: Record<string, string> = {
  META_ATINGIDA: "Meta de ganho atingida",
  LIMITE_PERDA: "Limite de perda atingido",
  SALDO_ESGOTADO: "Saldo esgotado",
  LIMITE_PERDA_E_SALDO_ESGOTADO: "Limite de perda atingido e saldo esgotado",
  MANUAL: "Encerramento manual",
}

const MOTIVOS_ESTIMATIVA: Record<string, string> = {
  SIMULACAO_MANUAL: "Simulação manual",
  SELECAO_SEM_ESTIMATIVA: "Desfecho sem estimativa",
  PARTIDA_FORA_DO_CONTEXTO_PRE_JOGO: "Partida fora do contexto pré-jogo",
  HISTORICO_INSUFICIENTE: "Histórico insuficiente",
  SEM_PROBABILIDADE_CONJUNTA: "Sem probabilidade conjunta",
  SEM_FICHAS_INDIVIDUAIS: "Fichas comprometidas no conjunto",
}

function formatarNumero(valor: number | string | null | undefined, formato = decimal): string {
  if (valor == null || !Number.isFinite(Number(valor))) return INDISPONIVEL
  return formato.format(Number(valor))
}

function saldo(valor: number | string | null | undefined, unidade: BancaHistorico["unidade_saldo"]): string {
  const texto = formatarNumero(valor)
  return texto === INDISPONIVEL || unidade === "LEGADO_MONETARIO" ? texto : `${texto} fichas`
}

function dataBr(iso: string | null | undefined): string {
  if (!iso) return INDISPONIVEL
  // Os timestamps históricos da API sem sufixo são UTC.
  const data = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}Z`)
  return Number.isNaN(data.getTime()) ? INDISPONIVEL : dataHora.format(data)
}

function motivoEstimativa(registro?: EstimativaRegistro | null): string {
  const motivo = registro?.motivo_indisponibilidade
  return motivo ? MOTIVOS_ESTIMATIVA[motivo] ?? motivo : "Sem estimativa registrada"
}

function probabilidade(registro?: EstimativaRegistro | null): string {
  return formatarNumero(registro?.probabilidade_estimada, percentual)
}

function descricaoEsperada(registro?: EstimativaRegistro | null): string {
  return registro?.valor_esperado_liquido == null
    ? `${INDISPONIVEL}\n${motivoEstimativa(registro)}`
    : saldo(registro.valor_esperado_liquido, "FICHAS")
}

export function gerarRelatorioMensalPdf(opts: {
  usuarioNome: string
  periodoLabel: string
  bancas: BancaHistorico[]
  sessaoIndividual?: boolean
}): void {
  const { usuarioNome, periodoLabel, sessaoIndividual } = opts
  const bancas = opts.bancas.filter((b) => b.status === "FECHADA").sort((a, b) =>
    (b.data_fechamento ?? "").localeCompare(a.data_fechamento ?? "") || b.id - a.id,
  )
  if (bancas.length === 0) return

  const doc = new jsPDF({ unit: "mm", format: "a4" })
  doc.setProperties({ title: "Relatório educativo de desempenho", author: "Dono do Jogo" })
  const largura = doc.internal.pageSize.getWidth()
  const altura = doc.internal.pageSize.getHeight()
  const larguraUtil = largura - 2 * MARGEM
  let y = TOPO

  function pagina() {
    doc.addPage()
    y = TOPO
  }

  function reservar(alturaNecessaria: number) {
    if (y + alturaNecessaria > altura - RODAPE) pagina()
  }

  function titulo(texto: string, principal = false) {
    reservar(28)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(principal ? 16 : 11)
    doc.setTextColor(...TEAL)
    doc.text(texto, MARGEM, y + (principal ? 6 : 4))
    y += principal ? 11 : 7
  }

  function paragrafo(texto: string) {
    doc.setFont("helvetica", "normal")
    doc.setFontSize(9)
    doc.setTextColor(...MUTED)
    const linhas: string[] = doc.splitTextToSize(texto, larguraUtil)
    for (const linha of linhas) {
      reservar(4.6)
      doc.text(linha, MARGEM, y + 3)
      y += 4.6
    }
    y += 2
  }

  function tabela(cabecalho: string[], linhas: string[][], colunas?: UserOptions["columnStyles"]) {
    autoTable(doc, {
      startY: y,
      theme: "striped",
      margin: { top: TOPO, bottom: RODAPE, left: MARGEM, right: MARGEM },
      styles: { font: "helvetica", fontSize: 8.5, cellPadding: { top: 1.6, bottom: 1.6, left: 1.7, right: 1.7 }, textColor: TEXTO, overflow: "linebreak" },
      headStyles: { fillColor: TEAL, textColor: [255, 255, 255], fontStyle: "bold" },
      showHead: "everyPage",
      rowPageBreak: "avoid",
      columnStyles: colunas,
      head: [cabecalho],
      body: linhas,
    })
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5
  }

  function medidas(linhas: string[][]) {
    tabela(["Indicador", "Valor"], linhas, { 0: { cellWidth: 94, fontStyle: "bold" } })
  }

  titulo("Relatório educativo de desempenho", true)
  titulo("Identificação")
  medidas([
    ["Participante", usuarioNome],
    ["Período analisado", periodoLabel],
    ["Data de emissão (Brasília)", dataHora.format(new Date())],
    ["Sessões incluídas", String(bancas.length)],
  ])
  paragrafo("Fichas virtuais para fins educativos, sem valor monetário. As sessões são identificadas abaixo pelo número de registro.")

  const grupos = [
    { titulo: "Sessões com fichas virtuais", unidade: "FICHAS" },
    { titulo: "Registros monetários legados", unidade: "LEGADO_MONETARIO" },
  ] as const

  for (const grupo of grupos) {
    const sessoes = bancas.filter((b) => b.unidade_saldo === grupo.unidade)
    if (!sessoes.length) continue

    if (grupo.unidade === "LEGADO_MONETARIO" && bancas.some((b) => b.unidade_saldo === "FICHAS")) pagina()
    titulo(grupo.titulo)
    if (grupo.unidade === "LEGADO_MONETARIO") {
      paragrafo("Valores na unidade monetária original, sem conversão para fichas. Comparação estatística e indicadores comportamentais de fichas não se aplicam a estes registros.")
    }

    for (const banca of sessoes) {
      reservar(38)
      titulo(`Sessão #${banca.id}`, true)
      titulo("Resumo do desempenho")
      const simulacoes = [...banca.apostas, ...banca.multiplas]
      const canceladas = simulacoes.filter((a) => a.resultado === "CANCELADA").length
      const unidade = banca.unidade_saldo
      const quantidade = (valor: number | null | undefined) => valor == null ? INDISPONIVEL : String(valor)
      medidas([
        ["Início (Brasília)", dataBr(banca.data_criacao)],
        ["Encerramento (Brasília)", dataBr(banca.data_fechamento)],
        ["Motivo do encerramento", banca.motivo_encerramento ? ENCERRAMENTOS[banca.motivo_encerramento] ?? banca.motivo_encerramento : INDISPONIVEL],
        ["Saldo inicial", saldo(banca.saldo_inicial, unidade)],
        ["Saldo final", saldo(banca.saldo_atual, unidade)],
        ["Meta de ganho", saldo(banca.meta_diaria, unidade)],
        ["Limite de perda", saldo(banca.stop_loss, unidade)],
        ["Resultado líquido realizado da sessão", saldo(banca.comparacao_retrospectiva?.resultado_liquido_sessao ?? banca.resultado_realizado, unidade)],
        ["Simulações registradas", String(simulacoes.length)],
        ["Ganhos / perdas / cancelamentos", `${banca.apostas_ganhas} / ${banca.apostas_perdidas} / ${canceladas}`],
      ])

      if (unidade === "FICHAS") {
        titulo("Comparação estatística")
        const comparacao = banca.comparacao_retrospectiva
        if (!comparacao?.simulacoes_calculaveis) {
          paragrafo("Comparação indisponível. Resultado esperado, observado e diferença exigem pelo menos uma simulação com estimativa calculável e resultado liquidado.")
        }
        medidas([
          ["Resultado líquido esperado nas elegíveis", saldo(comparacao?.resultado_esperado_elegivel, unidade)],
          ["Resultado líquido observado nas mesmas simulações", saldo(comparacao?.resultado_observado_elegivel, unidade)],
          ["Diferença entre observado e esperado", saldo(comparacao?.diferenca_observado_esperado, unidade)],
          ["Simulações com expectativa calculável", quantidade(comparacao?.simulacoes_calculaveis)],
          ["Simulações liquidadas sem dados suficientes", quantidade(comparacao?.simulacoes_sem_dados)],
          ["Cobertura estatística", formatarNumero(comparacao?.cobertura, percentual)],
        ])

        titulo("Análise comportamental")
        const analise = banca.analise_comportamental
        medidas([
          ["Aumentos após perdas confirmadas", quantidade(analise?.aumentos_apos_perdas)],
          ["Exposição individual máxima", formatarNumero(analise?.maior_exposicao_individual, percentual)],
          ["Exposição individual média", formatarNumero(analise?.exposicao_media, percentual)],
          ["Maior sequência de perdas", quantidade(analise?.maior_sequencia_perdas)],
          ["Maior exposição simultânea", saldo(analise?.maior_exposicao_simultanea, unidade)],
        ])

        titulo("Observações educativas")
        for (const observacao of analise?.observacoes ?? []) paragrafo(observacao)
      }

      titulo("Histórico detalhado")
      if (!simulacoes.length) paragrafo("Nenhuma simulação registrada nesta sessão.")
      const colunas = { 0: { cellWidth: 42 }, 1: { cellWidth: 21 }, 2: { cellWidth: 25 }, 3: { cellWidth: 23 }, 4: { cellWidth: 22 }, 5: { cellWidth: 25 }, 6: { cellWidth: 24 } }
      const cabecalho = ["Simulação e registro", "Valor", "Multiplicador", "Resultado", "Líquido", "Prob. registrada", "Esperado líquido"]
      if (banca.apostas.length) {
        tabela(cabecalho, banca.apostas.map((a) => [
          `Simples #${a.id}\n${rotuloSelecaoSimulada(a.tipo_aposta, a.partida_id)}\n${dataBr(a.estimativa_registro?.registrado_em ?? a.data)}`,
          saldo(a.estimativa_registro?.fichas_comprometidas ?? a.valor, unidade),
          formatarNumero(a.estimativa_registro?.multiplicador ?? a.odd),
          RESULTADOS[a.resultado] ?? a.resultado,
          saldo(a.lucro_prejuizo, unidade),
          probabilidade(a.estimativa_registro),
          descricaoEsperada(a.estimativa_registro),
        ]), colunas)
      }

      for (const multipla of banca.multiplas) {
        reservar(31)
        const registro = multipla.estimativa_registro
        const original = registro?.multiplicador
        const multiplicador = original != null && Number(original) !== multipla.odd_total
          ? `${formatarNumero(original)} inicial\n${formatarNumero(multipla.odd_total)} final`
          : formatarNumero(original ?? multipla.odd_total)
        tabela(cabecalho, [[
          `Múltipla #${multipla.id}\n${dataBr(registro?.registrado_em ?? multipla.data)}`,
          saldo(registro?.fichas_comprometidas ?? multipla.valor, unidade),
          multiplicador,
          RESULTADOS[multipla.resultado] ?? multipla.resultado,
          saldo(multipla.lucro_prejuizo, unidade),
          probabilidade(registro),
          descricaoEsperada(registro),
        ]], colunas)
        if (multipla.itens.length) {
          reservar(22)
          tabela([`Seleções da múltipla #${multipla.id}`, "Multiplicador", "Resultado", "Probabilidade registrada"], multipla.itens.map((i) => [
            `#${i.id} ${rotuloSelecaoSimulada(i.tipo_aposta, i.partida_id)}`,
            formatarNumero(i.estimativa_registro?.multiplicador ?? i.odd),
            RESULTADOS[i.resultado] ?? i.resultado,
            i.estimativa_registro?.probabilidade_estimada == null
              ? `${INDISPONIVEL}: ${motivoEstimativa(i.estimativa_registro)}`
              : probabilidade(i.estimativa_registro),
          ]))
        }
      }
      y += 5
    }
  }

  const totalPaginas = doc.getNumberOfPages()
  for (let i = 1; i <= totalPaginas; i++) {
    doc.setPage(i)
    doc.setFillColor(...TEAL)
    doc.rect(0, 0, largura, 19, "F")
    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.setTextColor(255, 255, 255)
    doc.text("Dono do Jogo", MARGEM, 12)
    doc.setFontSize(9)
    doc.text("Análise retrospectiva", largura - MARGEM, 12, { align: "right" })
    doc.setFont("helvetica", "normal")
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text("Dono do Jogo | Relatório educativo", MARGEM, altura - 9)
    doc.text(`Página ${i} de ${totalPaginas}`, largura - MARGEM, altura - 9, { align: "right" })
  }

  const sufixo = sessaoIndividual ? `sessao-${bancas[0].id}` : periodoLabel.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-")
  doc.save(`relatorio-educativo-${sufixo}.pdf`)
}

