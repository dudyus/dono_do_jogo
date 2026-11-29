import { expect, test, type Page } from "@playwright/test"
import fs from "node:fs"
import path from "node:path"

const apiUrl = "http://localhost:8000"
const directApiUrl = "http://127.0.0.1:8001"

function waitForApiResponse(page: Page, predicate: Parameters<Page["waitForResponse"]>[0]) {
  return page.waitForResponse(predicate, { timeout: 20_000 })
}

async function saveScreenshot(page: Page, name: string) {
  const file = test.info().outputPath("screenshots", name)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  await page.screenshot({ path: file, fullPage: true })
}

async function createWallet(page: Page, initial: number, target: number, stop: number) {
  const fields = page.locator("form input[type=number]")
  await fields.nth(0).fill(String(initial))
  await fields.nth(1).fill(String(target))
  await fields.nth(2).fill(String(stop))
  const responsePromise = waitForApiResponse(page, (response) =>
    new URL(response.url()).pathname === "/banca" && response.request().method() === "POST",
  )
  await page.getByRole("button", { name: "Criar carteira" }).click()
  const response = await responsePromise
  expect(response.status()).toBe(200)
  return (await response.json()) as {
    banca: { id: number; saldo_atual: number; saldo_referencia: number; unidade_saldo: string; status: string }
  }
}

test("fluxo funcional de carteira de fichas, encerramento e histórico", async ({ page }) => {
  const browserErrors: string[] = []
  const serverErrors: string[] = []
  page.on("pageerror", (error) => browserErrors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(message.text())
  })
  page.on("requestfailed", (request) => {
    const failure = request.failure()?.errorText ?? "request failed"
    // Next.js commonly aborts in-flight page data requests during navigation.
    if (failure !== "net::ERR_ABORTED") {
      browserErrors.push(`${request.method()} ${new URL(request.url()).pathname}: ${failure}`)
    }
  })
  page.on("dialog", async (dialog) => {
    browserErrors.push(`Dialog ${dialog.type()}: ${dialog.message()}`)
    await dialog.dismiss()
  })
  page.on("response", (response) => {
    if (response.status() >= 500) serverErrors.push(`${response.status()} ${new URL(response.url()).pathname}`)
  })
  await page.route(`${apiUrl}/**`, async (route) => {
    const upstream = await route.fetch({
      url: route.request().url().replace(apiUrl, directApiUrl),
      maxRetries: route.request().method() === "GET" ? 1 : 0,
    })
    await route.fulfill({ response: upstream })
  })

  const suffix = process.env.DDJ_E2E_NAME?.replace(/^Conta E2E /, "") ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const email = process.env.DDJ_E2E_EMAIL ?? `ddj.e2e.${suffix}@example.test`
  const password = process.env.DDJ_E2E_PASSWORD ?? `Tcc-E2E-${suffix}!Aa9`
  const userName = process.env.DDJ_E2E_NAME ?? `Conta E2E ${suffix}`
  const reuseAccount = Boolean(process.env.DDJ_E2E_EMAIL && process.env.DDJ_E2E_PASSWORD)

  if (reuseAccount) {
    await test.step("login da conta E2E", async () => {
      await page.goto("/login")
      const inputs = page.locator("form input")
      await inputs.nth(0).fill(email)
      await inputs.nth(1).fill(password)
      await page.getByRole("button", { name: "Login" }).click()
      await expect(page).toHaveURL(/\/$/)
      await page.goto("/perfil")
      await expect(page.getByText(userName)).toBeVisible()
      await page.goto("/historico")
      const walletLoad = waitForApiResponse(page, (response) =>
        new URL(response.url()).pathname.startsWith("/banca/ativa/"),
      )
      await page.goto("/banca")
      await walletLoad
      if (await page.getByRole("button", { name: /Encerrar sess/i }).count()) {
        const close = waitForApiResponse(page, (response) =>
          new URL(response.url()).pathname.endsWith("/fechar") && response.request().method() === "POST",
        )
        await page.getByRole("button", { name: /Encerrar sess/i }).click()
        expect((await close).status()).toBe(200)
        await expect(page.getByRole("heading", { name: "Carteira fechada" })).toBeVisible()
      }
      if (await page.getByRole("button", { name: /Criar nova carteira/i }).count()) {
        await page.getByRole("button", { name: /Criar nova carteira/i }).click()
      }
      await expect(page.getByRole("heading", { name: "Criar carteira de fichas" })).toBeVisible()
    })
  }

  if (!reuseAccount) {
  await test.step("cadastro, login, anamnese e navegação", async () => {
    await page.goto("/cadastro")
    const questionsResponsePromise = waitForApiResponse(page, (response) =>
      new URL(response.url()).pathname === "/perguntas" && response.request().method() === "GET",
    )
    const signup = waitForApiResponse(page, (response) =>
      new URL(response.url()).pathname === "/cadastro" && response.request().method() === "POST",
    )
    const inputs = page.locator("form input")
    await inputs.nth(0).fill(userName)
    await inputs.nth(1).fill(email)
    await inputs.nth(2).fill(password)
    await inputs.nth(3).fill(password)
    await saveScreenshot(page, "01-cadastro.png")
    await page.getByRole("button", { name: "Cadastrar" }).click()
    const signupResponse = await signup.catch((error) => {
      throw new Error(`${String(error)}; falhas de rede/console: ${browserErrors.join(" | ")}`)
    })
    expect(signupResponse.status()).toBe(200)
    await expect(page).toHaveURL(/\/onboarding/)
    // A primeira resposta pode chegar durante o redirect; caso já tenha chegado, a UI ainda expõe
    // as alternativas. Usar o DOM para concluir o fluxo mantém este teste na camada de navegador.
    const questionsResponse = await questionsResponsePromise
    const questions = await questionsResponse.json()
    const questionCount = Array.isArray(questions) ? questions.length : 0
    expect(questionCount).toBeGreaterThan(0)
    await expect(page.getByRole("heading", { name: "Perfil comportamental" })).toBeVisible()
    await expect(page.getByText(/resultado é educativo/)).toBeVisible()
    await saveScreenshot(page, "02-anamnese.png")
    for (let step = 0; step < questionCount; step += 1) {
      const alternative = questions[step].alternativas[0]
      await page.getByRole("button", { name: alternative.texto, exact: true }).click()
      await page.locator("button:visible").last().click()
    }
    await expect(page).toHaveURL(/\/$/)

    await page.goto("/perfil")
    await expect(page.getByText(userName)).toBeVisible()
    await page.goto("/historico")
    await expect(page.getByText(/Nenhuma carteira encerrada ainda/i)).toBeVisible()
    await page.goto("/banca")
    await expect(page.getByRole("heading", { name: "Criar carteira de fichas" })).toBeVisible()
  })

  }

  const auth = await page.evaluate(() => {
    const userKey = Object.keys(localStorage).find((key) => key.toLowerCase().includes("usuario"))
    const tokenKey = Object.keys(localStorage).find((key) => key.toLowerCase().includes("token"))
    const usuario = userKey ? JSON.parse(localStorage.getItem(userKey) ?? "null") : null
    const token = tokenKey ? localStorage.getItem(tokenKey) : null
    return { usuario, token }
  })
  expect(auth.usuario?.id).toBeTruthy()
  expect(auth.token).toBeTruthy()
  const headers = { Authorization: `Bearer ${auth.token}` }

  await test.step("login e validação da criação da carteira", async () => {
    if (!reuseAccount) {
    await page.getByRole("button", { name: new RegExp(userName) }).click()
    await page.getByRole("button", { name: "Sair" }).click()
    await expect(page).toHaveURL(/\/login/)
    const inputs = page.locator("form input")
    await inputs.nth(0).fill(email)
    await inputs.nth(1).fill(password)
    await page.getByRole("button", { name: "Login" }).click()
    await expect(page).toHaveURL(/\/$/)
    }
    await page.goto("/banca")

    const fields = page.locator("form input[type=number]")
    await fields.nth(0).fill("0")
    await fields.nth(1).fill("25")
    await fields.nth(2).fill("20")
    await page.getByRole("button", { name: "Criar carteira" }).click()
    await expect(page.getByText(/saldo inicial em fichas deve ser maior que zero/i)).toBeVisible()

    await fields.nth(0).fill("100")
    await fields.nth(1).fill("0")
    await page.getByRole("button", { name: "Criar carteira" }).click()
    await expect(page.getByText(/meta de ganho em fichas/i)).toBeVisible()

    await fields.nth(1).fill("25")
    await fields.nth(2).fill("101")
    await page.getByRole("button", { name: "Criar carteira" }).click()
    await expect(page.getByText(/limite de perda deve ser positivo/i)).toBeVisible()

    const invalidCases = [
      { saldo_inicial: 0, meta_diaria: 20, stop_loss: 20 },
      { saldo_inicial: 100, meta_diaria: 0, stop_loss: 20 },
      { saldo_inicial: 100, meta_diaria: 20, stop_loss: 101 },
    ]
    for (const data of invalidCases) {
      const response = await page.request.post(`${directApiUrl}/banca`, { headers, data: { usuario_id: auth.usuario.id, ...data } })
      expect(response.status()).toBe(422)
    }
    await saveScreenshot(page, "03-criar-carteira-validacao.png")
    const created = await createWallet(page, 100, 50, 30)
    expect(created.banca).toMatchObject({ saldo_atual: 100, saldo_referencia: 100, unidade_saldo: "FICHAS", status: "ATIVA" })
    await expect(page.getByText(/fichas virtuais sem valor monet/i)).toBeVisible()
    await expect(page.getByRole("button", { name: /dep[oó]sito|saque/i })).toHaveCount(0)
    await expect(page.locator("aside")).not.toContainText(/R\$|reais|BRL/i)
    await saveScreenshot(page, "04-carteira-ativa.png")

    const second = await page.request.post(`${directApiUrl}/banca`, {
      headers,
      data: { usuario_id: auth.usuario.id, saldo_inicial: 100, meta_diaria: 25, stop_loss: 20 },
    })
    expect(second.status()).toBe(409)
    for (const route of ["depositar", "sacar"]) {
      const response = await page.request.post(`${directApiUrl}/banca/${created.banca.id}/${route}`, { headers, data: { valor: 5 } })
      expect(response.status()).toBe(409)
    }
    const edit = await page.request.patch(`${directApiUrl}/banca/${created.banca.id}`, {
      headers,
      data: { meta_diaria: 999, stop_loss: 1 },
    })
    expect(edit.status()).toBe(409)
  })

  let firstWalletId = 0
  let simpleId = 0
  let multipleId = 0
  let multipleItemIds: number[] = []
  await test.step("simulações simples/múltiplas e encerramento com pendências", async () => {
    const simple = page.locator("div.border-dashed").first()
    await simple.getByRole("textbox").fill("Simples pendente E2E")
    await simple.locator("input[type=number]").nth(0).fill("2")
    await simple.locator("input[type=number]").nth(1).fill("20")
    const simpleResponsePromise = waitForApiResponse(page, (response) =>
      response.url() === `${apiUrl}/aposta` && response.request().method() === "POST",
    )
    await simple.getByRole("button", { name: "Adicionar" }).click()
    const simpleResponse = await simpleResponsePromise
    expect(simpleResponse.status()).toBe(200)
    const simpleResult = await simpleResponse.json()
    simpleId = simpleResult.aposta.id
    expect(simpleResult.banca).toMatchObject({ saldo_atual: 80, saldo_comprometido: 20, resultado_realizado: 0 })

    const multiple = page.locator("div.border-dashed").nth(1)
    await multiple.locator("input").nth(0).fill("Seleção E2E A")
    await multiple.locator("input[type=number]").nth(0).fill("2")
    await multiple.getByRole("button", { name: /Adicionar sele/ }).click()
    await multiple.locator("input").nth(2).fill("Seleção E2E B")
    await multiple.locator("input[type=number]").nth(1).fill("3")
    await multiple.locator("input[type=number]").nth(2).fill("10")
    const multiPromise = waitForApiResponse(page, (response) =>
      response.url() === `${apiUrl}/aposta-multipla` && response.request().method() === "POST",
    )
    await multiple.getByRole("button", { name: /Criar M/ }).click()
    const multiResponse = await multiPromise
    expect(multiResponse.status()).toBe(200)
    const multiResult = await multiResponse.json()
    multipleId = multiResult.multipla.id
    multipleItemIds = multiResult.multipla.itens.map((item: { id: number }) => item.id)
    firstWalletId = multiResult.banca.id
    expect(multiResult.banca).toMatchObject({ saldo_atual: 70, saldo_comprometido: 30, resultado_realizado: 0 })
    await expect(page.getByText("Simples pendente E2E")).toBeVisible()
    await expect(page.getByText("Seleção E2E A")).toBeVisible()

    const closePromise = waitForApiResponse(page, (response) =>
      response.url() === `${apiUrl}/banca/${firstWalletId}/fechar` && response.request().method() === "POST",
    )
    await page.getByRole("button", { name: /Encerrar sess/i }).click()
    const closeResponse = await closePromise
    expect(closeResponse.status()).toBe(200)
    expect((await closeResponse.json()).banca.status).toBe("ENCERRANDO")
    await expect(page.getByText(/Encerramento obrigat[oó]rio iniciado/i)).toBeVisible()
    await expect(page.getByText("Simples pendente E2E")).toBeVisible()
    await expect(page.getByRole("button", { name: "Adicionar" })).toHaveCount(0)
    await saveScreenshot(page, "05-carteira-encerrando.png")

    const cancelSimple = waitForApiResponse(page, (response) =>
      response.url() === `${apiUrl}/aposta/${simpleId}/resultado` && response.request().method() === "PATCH",
    )
    await page.getByRole("button", { name: "Cancelar", exact: true }).click()
    const cancelled = await cancelSimple
    expect(cancelled.status()).toBe(200)
    expect((await cancelled.json()).banca.status).toBe("ENCERRANDO")

    const pendingDropdowns = page.getByRole("button", { name: /Em andamento/i })
    await pendingDropdowns.first().click()
    await page.getByRole("button", { name: "Ganho", exact: true }).click()
    await expect(page.getByRole("button", { name: /Em andamento/i })).toHaveCount(1)
    await page.getByRole("button", { name: /Em andamento/i }).click()
    await page.getByRole("button", { name: "Ganho", exact: true }).click()
    await expect(page.getByRole("heading", { name: "Carteira fechada" })).toBeVisible()
    await expect(page.getByText(/encerramento manual/i)).toBeVisible()
    await saveScreenshot(page, "06-carteira-fechada-manual.png")

    const reactivation = await page.request.patch(`${directApiUrl}/banca/${firstWalletId}`, { headers, data: { status: "ATIVA" } })
    expect(reactivation.status()).toBe(409)
    const closedResult = await page.request.patch(`${directApiUrl}/aposta/${simpleId}/resultado`, {
      headers,
      data: { resultado: "GANHA" },
    })
    expect(closedResult.status()).toBe(409)
  })

  await test.step("encerramentos automáticos, cancelamento múltiplo e histórico", async () => {
    await page.getByRole("button", { name: /Criar nova carteira/i }).click()
    const targetWallet = await createWallet(page, 100, 10, 30)
    expect(targetWallet.banca.status).toBe("ATIVA")
    const simple = page.locator("div.border-dashed").first()
    await simple.getByRole("textbox").fill("Atingir meta E2E")
    await simple.locator("input[type=number]").nth(0).fill("2")
    await simple.locator("input[type=number]").nth(1).fill("10")
    const betPromise = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta` && response.request().method() === "POST")
    await simple.getByRole("button", { name: "Adicionar" }).click()
    const targetBet = await (await betPromise).json()
    await page.getByRole("button", { name: /Em andamento/i }).click()
    const targetResult = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta/${targetBet.aposta.id}/resultado`)
    await page.getByRole("button", { name: "Ganho", exact: true }).click()
    const won = await targetResult
    expect(won.status()).toBe(200)
    expect((await won.json()).banca).toMatchObject({ status: "FECHADA", motivo_encerramento: "META_ATINGIDA", saldo_atual: 110 })
    await expect(page.getByRole("heading", { name: "Carteira fechada" })).toBeVisible()
    await expect(page.getByText(/meta de ganho atingida/i)).toBeVisible()

    await page.getByRole("button", { name: /Criar nova carteira/i }).click()
    await createWallet(page, 100, 80, 20)
    const lossSection = page.locator("div.border-dashed").first()
    await lossSection.getByRole("textbox").fill("Limite de perda E2E")
    await lossSection.locator("input[type=number]").nth(0).fill("2")
    await lossSection.locator("input[type=number]").nth(1).fill("20")
    const lossPromise = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta` && response.request().method() === "POST")
    await lossSection.getByRole("button", { name: "Adicionar" }).click()
    const lossBet = await (await lossPromise).json()
    await page.getByRole("button", { name: /Em andamento/i }).click()
    const lossResult = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta/${lossBet.aposta.id}/resultado`)
    await page.getByRole("button", { name: "Perda", exact: true }).click()
    const lost = await lossResult
    expect(lost.status()).toBe(200)
    expect((await lost.json()).banca).toMatchObject({ status: "FECHADA", motivo_encerramento: "LIMITE_PERDA", saldo_atual: 80 })
    await expect(page.getByRole("heading", { name: "Carteira fechada" })).toBeVisible()

    await page.getByRole("button", { name: /Criar nova carteira/i }).click()
    await createWallet(page, 40, 50, 40)
    const emptySection = page.locator("div.border-dashed").first()
    await emptySection.getByRole("textbox").fill("Esgotar saldo E2E")
    await emptySection.locator("input[type=number]").nth(0).fill("2")
    await emptySection.locator("input[type=number]").nth(1).fill("40")
    const emptyBetPromise = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta` && response.request().method() === "POST")
    await emptySection.getByRole("button", { name: "Adicionar" }).click()
    const emptyBet = await (await emptyBetPromise).json()
    await page.getByRole("button", { name: /Em andamento/i }).click()
    const exhaustedResult = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta/${emptyBet.aposta.id}/resultado`)
    await page.getByRole("button", { name: "Perda", exact: true }).click()
    const exhausted = await exhaustedResult
    expect(exhausted.status()).toBe(200)
    expect((await exhausted.json()).banca).toMatchObject({ status: "FECHADA", motivo_encerramento: "LIMITE_PERDA_E_SALDO_ESGOTADO", saldo_atual: 0 })
    await expect(page.getByRole("heading", { name: "Carteira fechada" })).toBeVisible()

    await page.getByRole("button", { name: /Criar nova carteira/i }).click()
    await createWallet(page, 100, 80, 20)
    const cancelMulti = page.locator("div.border-dashed").nth(1)
    await cancelMulti.locator("input").nth(0).fill("Cancelar múltipla A")
    await cancelMulti.locator("input[type=number]").nth(0).fill("2")
    await cancelMulti.getByRole("button", { name: /Adicionar sele/ }).click()
    await cancelMulti.locator("input").nth(2).fill("Cancelar múltipla B")
    await cancelMulti.locator("input[type=number]").nth(1).fill("2")
    await cancelMulti.locator("input[type=number]").nth(2).fill("10")
    const cancelMultiPromise = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/aposta-multipla` && response.request().method() === "POST")
    await cancelMulti.getByRole("button", { name: /Criar M/ }).click()
    const multiForCancel = await (await cancelMultiPromise).json()
    const manualPromise = waitForApiResponse(page, (response) => response.url() === `${apiUrl}/banca/${multiForCancel.banca.id}/fechar`)
    await page.getByRole("button", { name: /Encerrar sess/i }).click()
    expect((await manualPromise).status()).toBe(200)
    const cancelMultiResult = waitForApiResponse(page, (response) =>
      response.url() === `${apiUrl}/aposta-multipla/${multiForCancel.multipla.id}/resultado` && response.request().method() === "PATCH",
    )
    await page.getByRole("button", { name: /Cancelar m/i }).click()
    const cancelledMultiple = await cancelMultiResult
    expect(cancelledMultiple.status()).toBe(200)
    expect((await cancelledMultiple.json()).banca).toMatchObject({ status: "FECHADA", saldo_atual: 100, resultado_realizado: 0 })
    await expect(page.getByRole("heading", { name: "Carteira fechada" })).toBeVisible()

    await page.goto("/historico")
    const historyResponse = await page.request.get(`${directApiUrl}/banca/historico/${auth.usuario.id}`, { headers })
    expect(historyResponse.status()).toBe(200)
    const history = await historyResponse.json()
    const reasons = (history.historico as Array<{ motivo_encerramento: string }>).map((item) => item.motivo_encerramento)
    expect(reasons).toContain("MANUAL")
    expect(reasons).toContain("META_ATINGIDA")
    expect(reasons).toContain("LIMITE_PERDA")
    expect(reasons).toContain("LIMITE_PERDA_E_SALDO_ESGOTADO")
    await expect(page.getByText(/MANUAL|Meta atingida|Limite de perda/i).first()).toBeVisible()
    await saveScreenshot(page, "07-historico.png")

    // Confere também que o histórico tem só carteiras fechadas e dados coerentes.
    for (const wallet of history.historico as Array<{ status: string; saldo_inicial: number; saldo_atual: number; unidade_saldo: string }>) {
      expect(wallet.status).toBe("FECHADA")
      expect(wallet.unidade_saldo).toBe("FICHAS")
      expect(Number.isFinite(wallet.saldo_inicial)).toBe(true)
      expect(Number.isFinite(wallet.saldo_atual)).toBe(true)
    }
    await expect(page.getByText(/legado n[aã]o convertido/i)).toHaveCount(0)
    await page.goto("/perfil")
    await expect(page.getByText(userName)).toBeVisible()
    await page.goto("/banca")
    await expect(page.getByRole("heading", { name: "Criar carteira de fichas" })).toBeVisible()
    const newAfterClosed = await page.request.post(`${directApiUrl}/banca`, {
      headers,
      data: { usuario_id: auth.usuario.id, saldo_inicial: 100, meta_diaria: 20, stop_loss: 20 },
    })
    expect(newAfterClosed.status()).toBe(200)
    const finalWallet = await newAfterClosed.json()
    expect(finalWallet.banca.status).toBe("ATIVA")
    // Deixa uma sessão limpa para que o próximo login/manual QA tenha uma conta testável.
    const finalClosed = await page.request.post(`${directApiUrl}/banca/${finalWallet.banca.id}/fechar`, { headers })
    expect(finalClosed.status()).toBe(200)
  })

  await test.step("verificações de console e respostas de servidor", async () => {
    expect(browserErrors, `Erros no console/navegador: ${browserErrors.join(" | ")}`).toEqual([])
    expect(serverErrors, `Respostas HTTP 5xx: ${serverErrors.join(" | ")}`).toEqual([])
  })
})
