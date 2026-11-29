import { expect, test } from "@playwright/test"

const publicApi = "http://localhost:8000"
const fixtureApi = "http://127.0.0.1:8001"

test("auditoria visual e funcional em desktop e mobile", async ({ page, request }, info) => {
  const falhas: string[] = []
  page.on("pageerror", (error) => falhas.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") falhas.push(message.text())
  })
  page.on("requestfailed", (req) => {
    const erro = req.failure()?.errorText
    if (erro !== "net::ERR_ABORTED") falhas.push(`${req.method()} ${new URL(req.url()).pathname}: ${erro}`)
  })
  page.on("response", (res) => {
    if (!res.ok() && res.status() >= 400) falhas.push(`${res.status()} ${new URL(res.url()).pathname}`)
  })
  await page.route(`${publicApi}/**`, async (route) => {
    await route.fulfill({ response: await route.fetch({
      url: route.request().url().replace(publicApi, fixtureApi),
      maxRetries: route.request().method() === "GET" ? 1 : 0,
    }) })
  })

  const cadastro = await request.post(`${fixtureApi}/cadastro`, {
    data: { nome: "Participante de demonstração", email: `auditoria.${Date.now()}@example.test`, senha: "Somente-Testes!486" },
  })
  expect(cadastro.ok()).toBeTruthy()
  const usuario = await cadastro.json()
  const headers = { Authorization: `Bearer ${usuario.token}` }
  async function post(path: string, data?: Record<string, unknown>) {
    const result = await request.post(`${fixtureApi}${path}`, { headers, data })
    expect(result.ok(), path).toBeTruthy()
    return result.json()
  }
  const partidas = await request.get(`${fixtureApi}/partidas/proximas`)
  const { id: partidaId } = (await partidas.json()).partidas[0]
  const carteira = { usuario_id: usuario.id, saldo_inicial: 100, meta_diaria: 50, stop_loss: 50 }
  const encerrada = (await post("/banca", carteira)).banca
  const simples = (await post("/aposta", {
    banca_id: encerrada.id, usuario_id: usuario.id, partida_id: partidaId, tipo_aposta: "h2h_casa", odd: 2, valor: 10,
  })).aposta
  expect((await request.patch(`${fixtureApi}/aposta/${simples.id}/resultado`, { headers, data: { resultado: "PERDIDA" } })).ok()).toBeTruthy()
  await post(`/banca/${encerrada.id}/fechar`)
  const ativa = (await post("/banca", carteira)).banca
  await post("/aposta", {
    banca_id: ativa.id, usuario_id: usuario.id,
    tipo_aposta: "Exemplo de seleção simulada com uma descrição longa", odd: 2, valor: 10,
  })
  await post("/aposta-multipla", {
    banca_id: ativa.id, usuario_id: usuario.id, valor: 5,
    itens: [{ tipo_aposta: "Primeira seleção", odd: 2 }, { tipo_aposta: "Segunda seleção", odd: 3 }],
  })

  const negado = await request.get(`${fixtureApi}/banca/historico/${usuario.id + 1}`, { headers })
  expect(negado.status()).toBe(403)
  expect((await request.get(`${fixtureApi}/banca/historico/${usuario.id}`)).status()).toBe(401)

  await page.goto("/login")
  await page.getByLabel("Email", { exact: true }).fill(usuario.email)
  await page.getByLabel("Senha", { exact: true }).fill("Somente-Testes!486")
  const manter = page.getByRole("checkbox", { name: "Manter conectado" })
  await manter.focus()
  await page.keyboard.press("Space")
  await expect(manter).not.toBeChecked()
  await page.getByRole("button", { name: "Login", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  expect(await page.evaluate(() => ({
    temporaria: Boolean(sessionStorage.getItem("ddj_token")),
    persistente: Boolean(localStorage.getItem("ddj_token")),
  }))).toEqual({ temporaria: true, persistente: false })

  await page.addInitScript(({ id, nome, email, token }) => {
    localStorage.setItem("ddj_usuario", JSON.stringify({ id, nome, email, perfil_risco: null }))
    localStorage.setItem("ddj_token", token)
  }, usuario)

  const telas = [
    ["/", "Simulação esportiva", "inicio"],
    [`/partida/${partidaId}`, "Análise estatística", "partida"],
    ["/login", "Acessar minha conta", "login"],
    ["/cadastro", "Criar minha conta", "cadastro"],
    ["/onboarding", "Perfil comportamental", "anamnese"],
    ["/perfil", "Informações de perfil", "perfil"],
    ["/banca", "Nova simulação múltipla", "carteira"],
    ["/historico", "Comportamentos observados na sessão", "historico"],
  ]

  for (const [modo, largura, altura] of [["desktop", 1440, 1000], ["mobile", 390, 844]] as const) {
    await page.setViewportSize({ width: largura, height: altura })
    for (const [rota, texto, tela] of telas) {
      await page.goto(rota)
      if (tela === "historico") {
        await page.getByRole("button", { name: "Detalhes da sessão" }).click()
        await expect(page.getByRole("button", { name: "Exportar PDF da sessão" })).toBeVisible()
      }
      if (tela === "inicio") await expect(page.getByRole("link", { name: /Analisar partida/i })).toBeVisible()
      await expect(page.getByText(texto, { exact: true }).first(), tela).toBeVisible()
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: `${modo}/${tela} sem estouro horizontal` }).toBeLessThanOrEqual(largura)
      await page.screenshot({ path: info.outputPath(`${modo}-${tela}.png`), fullPage: true })
    }
  }

  await page.getByRole("navigation", { name: "Navegação principal" }).getByRole("link", { name: "Início" }).click()
  await expect(page).toHaveURL(/\/$/)
  await page.goto("/perfil")
  await page.getByRole("button", { name: "Editar nome" }).click()
  await page.locator("input:focus").fill("Perfil fictício atualizado")
  await page.getByRole("button", { name: "Salvar" }).click()
  await expect(page.getByText("Perfil fictício atualizado", { exact: true }).first()).toBeVisible()

  await page.route(`${publicApi}/banca/ativa/${usuario.id}`, (route) => route.fulfill({
    json: { banca: { ...ativa, unidade_saldo: "LEGADO_MONETARIO" }, suporta_estimativa_registro: true },
  }))
  await page.goto("/banca")
  await expect(page.getByText("Carteira monetária legada. Valores na unidade original.")).toBeVisible()
  await expect(page.getByRole("checkbox", { name: "Vincular a uma partida" })).toHaveCount(0)
  await expect(page.locator("aside")).not.toContainText(/fichas/i)
  await page.screenshot({ path: info.outputPath("mobile-carteira-legada.png"), fullPage: true })
  expect(falhas).toEqual([])
})

