# Dono do Jogo · Interface

Plataforma educativa de simulações esportivas com fichas virtuais. A interface
apresenta partidas para estudo, estimativas heurísticas e exercícios
retrospectivos sobre incerteza e risco. As fichas não possuem valor monetário.

## Tecnologias

Next.js com App Router, React, TypeScript e Tailwind CSS. A interface usa
componentes Radix e ícones Lucide, consulta a API FastAPI e gera PDFs
localmente no navegador com jsPDF e jspdf-autotable. Os testes usam
Playwright e Chromium. Use Node.js 24 e npm para reproduzir este ambiente.

## Início no Windows (PowerShell)

Inicie primeiro o backend conforme o README da API. Nesta pasta, execute:

```powershell
npm.cmd ci
npm.cmd run dev -- --webpack --hostname 127.0.0.1 --port 3000
```

Abra http://localhost:3000. A API padrão é http://localhost:8000. Desmarque **Manter conectado** para manter a sessão apenas na aba.
Para outro endereço, defina `NEXT_PUBLIC_API_URL` num arquivo `.env.local`
apenas com a URL pública da API. Valores `NEXT_PUBLIC_*` vão para o navegador.
Confira as origens permitidas na configuração do backend.

## Testes e build

```powershell
.\node_modules\.bin\playwright.cmd install chromium
.\node_modules\.bin\tsc.cmd --noEmit --incremental false
npm.cmd run test:e2e
npm.cmd run build
npm.cmd run start -- --hostname 127.0.0.1 --port 3000
```

Para usar o servidor de produção na porta 3000, pare antes o de desenvolvimento.
O Playwright usa a estrutura de pastas distribuída junto com o projeto. Se o
Python da API estiver em um caminho diferente, configure `DDJ_PYTHON` com o
executável correspondente. O relatório fica em `artifacts/playwright-report`
e os downloads e capturas ficam em `artifacts/playwright-results`.

## Roteiro de demonstração

1. Cadastre uma conta fictícia e responda a anamnese. Abra o perfil para
   mostrar o caráter educativo do questionário.
2. No início, abra uma partida e mostre a origem dos placares, a amostra e
   a diferença entre probabilidade estimada e desfecho.
3. Crie uma carteira, registre uma simulação simples vinculada a uma
   partida com histórico e outra manual ou múltipla. Demonstre ganho,
   perda ou cancelamento e o encerramento após liquidar pendências.
4. No Histórico, abra a sessão. Mostre o resultado total, o subconjunto
   comparável, a cobertura e os indicadores comportamentais. Entradas
   antigas sem dados suficientes aparecem como indisponíveis.
5. Exporte o PDF individual nos detalhes e o mensal no filtro por mês.
   Sessões legadas ficam separadas e mantêm a unidade monetária original.

Use uma conta de demonstração e dados fictícios nas capturas públicas. Os
critérios dos indicadores, fórmulas e migrations estão no README da API.
