# Orquestrador para Codex

> **Ainda não testado em um Codex real.** Montado a partir da documentação oficial; só o `guard.mjs` foi testado com chamadas simuladas.

## Instalação

Copie as pastas `.codex` e `.agents` para a raiz do seu projeto. Depois:

1. Inicie o `codex` **na raiz do projeto** e marque o projeto como confiável.
2. Rode `/hooks` e aprove o hook. Sem isso ele não roda.
3. Para o orquestrador usar o Astra, inicie com `codex -m gpt-6.3-astra -c model_reasoning_effort="high"`.
4. Chame a skill: `$orquestrador` seguido do objetivo.

Requer [Node.js](https://nodejs.org) (ou Bun: troque `node` por `bun` em `.codex/hooks.json`) e [CodeGraph](https://www.npmjs.com/package/@colbymchenry/codegraph). Acrescente `memoria/` ao `.gitignore`.

## Diferenças em relação à versão do Claude Code

- O orquestrador é uma skill, não um agente de sessão.
- O hook não sabe qual subagent está chamando. Ele só limita edições via `apply_patch` (`.env`, fora do projeto e `memoria/escopo.txt`).
- A regra de o orquestrador ler só `memoria/` e `docs/` é apenas uma instrução.
- Comandos de shell podem escrever arquivos sem passar pelo hook.
- Os subagents herdam o sandbox da sessão; cada um define o próprio modelo e esforço.
- O `tester` usa o Terra, que exige Codex CLI 0.159.0 ou mais recente. Os nomes dos modelos vieram da documentação e não foram testados.
- Se uma sessão normal for bloqueada, esvazie `memoria/escopo.txt`.
