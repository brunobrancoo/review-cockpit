# Code Review Cockpit

Página local (porta **4332**) pra revisar as threads que a IA sugere num PR, uma de cada vez, e conversar com ela sem travar o terminal.

## Rodar

```bash
npm install
npm start        # http://localhost:4332  (PORT=xxxx pra trocar)
```

## Fluxo

1. A IA (a sessão que fez o review) escreve o review em `data/review.json`.
2. Você abre `localhost:4332` e vê um card por thread:
   - **código** com syntax highlight (Shiki / engine do VS Code) e a faixa das linhas do comentário destacada, com ±10 de contexto;
   - **Por que esse comentário**: o argumento da IA + um input pra você perguntar, discordar, aprender;
   - **Comentário sugerido**: o texto pronto pro PR + um input pra pedir "mais humano", "mais curto", mudar o tom;
   - no fim, um **prompt geral**.
3. Você digita num input e dá Enter. Isso dispara um **agent headless** (`claude -p`) com o contexto daquele card. A resposta aparece no próprio card. Cada card mantém a conversa (o agent é retomado via `--resume`), e **nada disso trava seu terminal**.

## `data/review.json`

```jsonc
{
  "title": "PR #123 ...",
  "prUrl": "https://github.com/org/repo/pull/123",
  "threads": [
    {
      "id": "t1",
      "file": "src/foo.ts",
      "language": "typescript",
      "startLine": 92,        // número real da 1ª linha do trecho
      "highlightStart": 101,  // faixa do comentário (números de linha do arquivo)
      "highlightEnd": 103,
      "code": "…trecho com ±10 linhas…",
      "explanation": "por que o comentário importa",
      "comment": "sugestão pronta pro PR"
    }
  ]
}
```

O arquivo é lido a cada request, então dá pra trocar o review sem reiniciar o server.

## Sessão-mãe fica em sync

Toda interação sua na página é gravada em `data/activity.jsonl` (um JSON por linha: `ts`, `threadId`, `kind`, `prompt`, `answer`). Quando o agent reescreve um comentário, ele já atualiza `data/review.json`. A sessão que fez o review pode observar o `activity.jsonl` pra não ficar desatualizada do que você discutiu / mudou.

## Peças

- `server/index.js` — Express (4332) + Vite em middleware mode (porta única) + API.
- `server/agent.js` — spawna `claude -p`, mantém 1 sessão por (thread, tipo de box).
- `server/store.js` — lê/escreve `review.json`, aplica reescrita de comentário, loga atividade.
- `web/` — React + Shiki.
