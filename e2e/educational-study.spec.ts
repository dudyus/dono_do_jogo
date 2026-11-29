import { expect, test } from "@playwright/test"

const upstream = "http://127.0.0.1:8001"
const publicApi = "http://localhost:8000"

test("partidas para estudo, análise heurística e rota antiga", async ({ page, request }) => {
  const queries: string[] = []
  await page.route(`${publicApi}/**`, async (route) => {
    const url = route.request().url()
    queries.push(new URL(url).search)
    await route.fulfill({ response: await route.fetch({ url: url.replace(publicApi, upstream) }) })
  })

  await page.addInitScript(() => {
    localStorage.setItem("ddj_usuario", JSON.stringify({ id: 123, nome: "Estudante", perfil_risco: "AGRESSIVO" }))
  })

  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Simulação esportiva" })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Partidas disponíveis para estudo" })).toBeVisible()
  const partida = page.getByRole("link", { name: /Arsenal.*Chelsea.*Analisar partida/i })
  await expect(partida).toBeVisible()
  await expect(page.getByText(/melhor aposta|risco alto|apostas destacadas/i)).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath("01-inicio.png"), fullPage: true })
  await partida.click()

  await expect(page.getByRole("heading", { name: "Análise estatística" })).toBeVisible()
  await expect(page.getByText(/estimativas geradas por um modelo heurístico/)).toBeVisible()
  await expect(page.getByRole("heading", { name: "Histórico usado no modelo" })).toBeVisible()
  await expect(page.getByText("2 partidas na amostra")).toHaveCount(2)
  await expect(page.getByText(/Gols marcados: 6/)).toBeVisible()
  await expect(page.getByText(/Gols sofridos: 6/)).toBeVisible()
  await expect(page.getByText(/Football-Data\.org/)).toBeVisible()
  await expect(page.getByText(/maior vantagem|melhor aposta|odd |mais segura/i)).toHaveCount(0)
  expect(queries).toContain("?limite=10")
  expect(queries.every((query) => !new URLSearchParams(query).has("usuario_id"))).toBeTruthy()
  await page.screenshot({ path: test.info().outputPath("02-analise.png"), fullPage: true })

  const matchPath = new URL(page.url()).pathname
  const descricao = await request.get(`${upstream}${matchPath.replace("/partida/", "/partidas/")}/analise`)
  const compatibilidade = await request.get(`${upstream}${matchPath.replace("/partida/", "/partidas/")}/recomendacao?usuario_id=123`)
  expect(descricao.ok()).toBeTruthy()
  expect(compatibilidade.ok()).toBeTruthy()
  const dados = await descricao.json()
  expect(await compatibilidade.json()).toEqual(dados)
  expect(dados).not.toHaveProperty("melhor_aposta")
  expect(dados).not.toHaveProperty("risco")
  const catalogue = await request.get(`${upstream}${matchPath.replace("/partida/", "/partidas/")}/odds`)
  expect(catalogue.ok()).toBeTruthy()
  expect((await catalogue.json()).odds).toEqual(expect.arrayContaining([
    expect.objectContaining({ origem: "SIMULADA" }),
  ]))
  expect((await request.get(`${upstream}/importar`)).status()).toBe(404)
  const prob = dados.probabilidades
  expect(prob.h2h_casa + prob.h2h_empate + prob.h2h_fora).toBeCloseTo(1, 3)
  expect(prob["gols_over_2.5"] + prob["gols_under_2.5"]).toBeCloseTo(1, 4)

  await page.goto(`${matchPath}/apostas-destacadas`)
  await expect(page).toHaveURL(new RegExp(`${matchPath}$`))
  await expect(page.getByRole("heading", { name: "Análise estatística" })).toBeVisible()
})

