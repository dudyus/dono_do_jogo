import { readFile } from "node:fs/promises"
import { expect, test } from "@playwright/test"
import type { Aposta, BancaHistorico } from "../lib/api"

const data = "2026-11-20T18:00:00"
const base: BancaHistorico = {
  id: 101, usuario_id: 42, saldo_inicial: 100, saldo_atual: 100, saldo_referencia: 100,
  meta_diaria: 40, stop_loss: 35, saldo_comprometido: 0, saldo_total: 100,
  resultado_realizado: 0, unidade_saldo: "FICHAS", status: "FECHADA",
  data_criacao: data, data_fechamento: "2026-11-22T18:00:00", data_encerramento: null,
  motivo_encerramento: "MANUAL", resultado_final: "Fechada",
  apostas_ganhas: 0, apostas_perdidas: 0, apostas: [], multiplas: [],
}

function simulacao(id: number, bancaId: number, resultado: Aposta["resultado"]): Aposta {
  return {
    id, banca_id: bancaId, partida_id: null, resultado, data,
    tipo_aposta: `Seleção educativa #${id} para observar a incerteza em resultados esportivos`,
    odd: 2, valor: 10,
    lucro_prejuizo: resultado === "GANHA" ? 10 : resultado === "PERDIDA" ? -10 : 0,
  }
}

const semEstimativas: BancaHistorico = {
  ...base,
  apostas_perdidas: 1,
  saldo_atual: 90, saldo_total: 90, resultado_realizado: -10,
  apostas: [simulacao(1, 101, "PERDIDA"), simulacao(2, 101, "CANCELADA")],
  comparacao_retrospectiva: {
    resultado_liquido_sessao: "-10.00", resultado_observado_elegivel: null, resultado_esperado_elegivel: null,
    diferenca_observado_esperado: null, simulacoes_calculaveis: 0, simulacoes_sem_dados: 1, cobertura: "0.0000",
  },
  analise_comportamental: {
    aumentos_apos_perdas: null, maior_exposicao_individual: null, exposicao_media: null,
    maior_sequencia_perdas: null, maior_exposicao_simultanea: null, observacoes: [],
  },
}

const exemplosLongos = Array.from({ length: 54 }, (_, index) => simulacao(1000 + index, 102, "CANCELADA"))

const longa: BancaHistorico = {
  ...base, id: 102, data_fechamento: "2026-12-01T02:00:00",
  apostas_ganhas: 1, apostas_perdidas: 1,
  apostas: [...exemplosLongos, {
    ...simulacao(1054, 102, "GANHA"),
    estimativa_registro: {
      fichas_comprometidas: "10.00", multiplicador: "2.00", registrado_em: data,
      probabilidade_estimada: "0.5000", valor_esperado_liquido: "0.00", motivo_indisponibilidade: null,
    },
  }],
  multiplas: [{
    id: 75, usuario_id: 42, banca_id: 102, data, valor: 10, odd_total: 2,
    lucro_prejuizo: -10, resultado: "PERDIDA",
    estimativa_registro: {
      fichas_comprometidas: "10.00", multiplicador: "4.00", registrado_em: data,
      probabilidade_estimada: null, valor_esperado_liquido: null, motivo_indisponibilidade: "SEM_PROBABILIDADE_CONJUNTA",
    },
    itens: [{
      id: 85, multipla_id: 75, partida_id: 3, tipo_aposta: "h2h_fora", odd: 2, resultado: "PERDIDA",
      estimativa_registro: {
        fichas_comprometidas: null, multiplicador: "2.00", registrado_em: data,
        probabilidade_estimada: "0.4000", valor_esperado_liquido: null, motivo_indisponibilidade: "SEM_FICHAS_INDIVIDUAIS",
      },
    }, { id: 86, multipla_id: 75, partida_id: null, tipo_aposta: "Seleção cancelada", odd: 2, resultado: "CANCELADA" }],
  }],
  comparacao_retrospectiva: {
    resultado_liquido_sessao: "0.00", resultado_observado_elegivel: "10.00", resultado_esperado_elegivel: "0.00",
    diferenca_observado_esperado: "10.00", simulacoes_calculaveis: 1, simulacoes_sem_dados: 1, cobertura: "0.5000",
  },
  analise_comportamental: {
    aumentos_apos_perdas: 0, maior_exposicao_individual: "0.1000", exposicao_media: "0.1000",
    maior_sequencia_perdas: 1, maior_exposicao_simultanea: "10.00",
    observacoes: ["Cada resultado envolve incerteza. Resultados anteriores não garantem resultados futuros."],
  },
}

const legado: BancaHistorico = {
  ...base, id: 201, unidade_saldo: "LEGADO_MONETARIO",
  saldo_inicial: 123.45, saldo_atual: 113.45, saldo_total: 113.45, resultado_realizado: -10,
  apostas_perdidas: 1, apostas: [simulacao(550, 201, "PERDIDA")],
  comparacao_retrospectiva: null, analise_comportamental: null,
}

test("exporta PDF mensal extenso com sessões separadas e registros legados", async ({ page }, info) => {
  await page.addInitScript(() => {
    localStorage.setItem("ddj_usuario", JSON.stringify({ id: 42, nome: "Participante fictícia" }))
    localStorage.setItem("ddj_token", "fixture")
  })
  await page.route("http://localhost:8000/banca/historico/42", (route) => route.fulfill({
    json: { historico: [longa, semEstimativas, legado, { ...base, id: 999, data_fechamento: "2026-12-05T12:00:00" }] },
  }))

  await page.goto("/historico")
  await page.getByRole("button", { name: "Nov 2026" }).click()
  await expect(page.getByRole("button", { name: "Detalhes da sessão" })).toHaveCount(3)

  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: "Gerar PDF", exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe("relatorio-educativo-nov-2026.pdf")
  const mensal = info.outputPath("educativo-mensal.pdf")
  await download.saveAs(mensal)
  const conteudo = await readFile(mensal)
  expect(conteudo.subarray(0, 5).toString()).toBe("%PDF-")
  expect(conteudo.toString("latin1").match(/\/Type \/Page\b/g)?.length ?? 0).toBeGreaterThan(3)

  await page.getByRole("button", { name: "Detalhes da sessão" }).nth(1).click()
  const individualPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar PDF da sessão" }).click()
  const individual = await individualPromise
  expect(individual.suggestedFilename()).toBe("relatorio-educativo-sessao-101.pdf")
  await individual.saveAs(info.outputPath("educativo-sem-estimativas.pdf"))
})

