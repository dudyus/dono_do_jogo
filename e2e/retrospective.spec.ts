import { expect, test } from "@playwright/test"

const upstream = "http://127.0.0.1:8001"
const publicApi = "http://localhost:8000"

test("registra seleção vinculada e compara somente simulações elegíveis", async ({ page, request }) => {
  test.setTimeout(60_000)
  const email = `retrospectiva.${Date.now()}@example.test`
  const cadastro = await request.post(`${upstream}/cadastro`, {
    data: { nome: "Estudante", email, senha: "Teste-Retrospectiva!129" },
  })
  expect(cadastro.ok()).toBeTruthy()
  const { id, nome, token } = await cadastro.json()
  const headers = { Authorization: `Bearer ${token}` }

  const carteira = await request.post(`${upstream}/banca`, {
    headers, data: { usuario_id: id, saldo_inicial: 100, meta_diaria: 50, stop_loss: 50 },
  })
  expect(carteira.ok()).toBeTruthy()
  const { banca } = await carteira.json()

  await page.addInitScript(({ usuario, token }) => {
    localStorage.setItem("ddj_usuario", JSON.stringify(usuario))
    localStorage.setItem("ddj_token", token)
  }, { usuario: { id, nome, email }, token })
  await page.route(`${publicApi}/**`, async (route) => {
    const url = route.request().url().replace(publicApi, upstream)
    await route.fulfill({ response: await route.fetch({ url }) })
  })

  await page.goto("/banca")
  await page.getByRole("checkbox", { name: "Vincular a uma partida" }).check()
  const partida = page.getByRole("combobox", { name: "Partida", exact: true })
  await expect(partida.locator("option").filter({ hasText: /Arsenal FC.*Chelsea FC/ })).toHaveCount(1)
  await partida.selectOption({ index: 1 })
  await page.getByLabel("Desfecho simulado").selectOption("h2h_casa")
  const ficha = page.locator("div.border-dashed").filter({ hasText: "Nova simulação simples" })
  await ficha.getByRole("spinbutton").nth(0).fill("2")
  await ficha.getByRole("spinbutton").nth(1).fill("10")
  const registrada = page.waitForResponse((res) => res.url() === `${publicApi}/aposta` && res.request().method() === "POST")
  await ficha.getByRole("button", { name: "Adicionar" }).click()
  const criada = await registrada
  expect(criada.ok()).toBeTruthy()
  const { aposta } = await criada.json()
  expect(aposta).not.toHaveProperty("estimativa_registro")
  expect(aposta.partida_id).toBeTruthy()

  const manual = await request.post(`${upstream}/aposta`, {
    headers, data: { banca_id: banca.id, usuario_id: id, tipo_aposta: "Simulação manual", odd: 2, valor: 10 },
  })
  expect(manual.ok()).toBeTruthy()
  const manualId = (await manual.json()).aposta.id
  for (const [apostaId, resultado] of [[aposta.id, "GANHA"], [manualId, "PERDIDA"]]) {
    const liquidada = await request.patch(`${upstream}/aposta/${apostaId}/resultado`, { headers, data: { resultado } })
    expect(liquidada.ok()).toBeTruthy()
  }
  const fechada = await request.post(`${upstream}/banca/${banca.id}/fechar`, { headers })
  expect(fechada.ok()).toBeTruthy()

  await page.goto("/historico")
  await page.getByRole("button", { name: "Detalhes da sessão" }).click()
  const comparacao = page.getByRole("heading", { name: "Comparação retrospectiva" }).locator("..")
  await expect(comparacao).toContainText("50%")
  await expect(comparacao).toContainText("Resultado esperado nas mesmas simulações")
  await expect(comparacao).toContainText("5,20 fichas")
  await expect(comparacao).toContainText("4,80 fichas")
  await expect(comparacao).toContainText("A diferença usa o mesmo conjunto")
  const comportamento = page.getByRole("heading", { name: "Comportamentos observados na sessão" }).locator("..")
  await expect(comportamento).toContainText("Maior exposição individual")
  await expect(comportamento).toContainText("11,11%")
  await expect(comportamento).toContainText("20,00 fichas")
  await expect(comportamento).toContainText("As probabilidades são estimativas heurísticas")
  await expect(comportamento).toContainText("4,80 fichas acima do esperado")
  await page.screenshot({ path: test.info().outputPath("retrospectiva-e-comportamentos.png"), fullPage: true })
  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: "Exportar PDF da sessão" }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe(`relatorio-educativo-sessao-${banca.id}.pdf`)
  await download.saveAs(test.info().outputPath("educativo-sessao.pdf"))

  const lista = await request.get(`${upstream}/partidas/proximas`)
  const partidaId = (await lista.json()).partidas[0].id

  async function criarSessao() {
    const resposta = await request.post(`${upstream}/banca`, {
      headers, data: { usuario_id: id, saldo_inicial: 100, meta_diaria: 50, stop_loss: 30 },
    })
    expect(resposta.ok()).toBeTruthy()
    return (await resposta.json()).banca.id as number
  }

  async function registrarELiquidar(bancaId: number, valor: number, resultado: string, vinculada: boolean) {
    const registro = await request.post(`${upstream}/aposta`, {
      headers,
      data: {
        banca_id: bancaId, usuario_id: id, odd: 2, valor,
        partida_id: vinculada ? partidaId : undefined,
        tipo_aposta: vinculada ? "h2h_casa" : "Simulação manual",
      },
    })
    expect(registro.ok()).toBeTruthy()
    const { aposta: simulacao } = await registro.json()
    const liquidacao = await request.patch(`${upstream}/aposta/${simulacao.id}/resultado`, { headers, data: { resultado } })
    expect(liquidacao.ok()).toBeTruthy()
  }

  async function exportarSessao(bancaId: number, arquivo: string, trechos: string[]) {
    await page.goto("/historico")
    await page.getByRole("button", { name: "Detalhes da sessão" }).first().click()
    const painel = page.getByRole("heading", { name: "Comportamentos observados na sessão" }).locator("..")
    for (const trecho of trechos) await expect(painel).toContainText(trecho)
    const evento = page.waitForEvent("download")
    await page.getByRole("button", { name: "Exportar PDF da sessão" }).click()
    const pdf = await evento
    expect(pdf.suggestedFilename()).toBe(`relatorio-educativo-sessao-${bancaId}.pdf`)
    await pdf.saveAs(test.info().outputPath(arquivo))
  }

  const perdas = await criarSessao()
  await registrarELiquidar(perdas, 10, "PERDIDA", true)
  await registrarELiquidar(perdas, 20, "PERDIDA", true)
  await exportarSessao(perdas, "observacoes-perdas.pdf", [
    "Em 1 nova entrada", "2 perdas consecutivas", "45,60 fichas abaixo do esperado", "limite de perda atingido",
  ])

  const semEstimativa = await criarSessao()
  await registrarELiquidar(semEstimativa, 10, "GANHA", false)
  expect((await request.post(`${upstream}/banca/${semEstimativa}/fechar`, { headers })).ok()).toBeTruthy()
  await exportarSessao(semEstimativa, "observacoes-sem-estimativa.pdf", [
    "Resultado líquido da sessão: 10,00 fichas", "A cobertura foi de 0%", "Faltaram dados para comparar",
  ])

  const exportacaoMensal = page.waitForEvent("download")
  await page.getByRole("button", { name: "Gerar PDF", exact: true }).click()
  await (await exportacaoMensal).saveAs(test.info().outputPath("observacoes-mensal.pdf"))

})

