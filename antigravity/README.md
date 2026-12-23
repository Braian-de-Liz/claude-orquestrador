# Orquestrador para Antigravity

Versão do orquestrador para o Google Antigravity (testada em parte com o CLI `agy` 1.6.2 no Windows).

## Instalação

Copie a pasta `.agents` para a raiz do seu projeto (se já houver `.agents/hooks.json`, junte os blocos) e rode, na raiz:

```sh
agy --agent orquestrador --model gemini-4-carbon-high
```

Requer [Node.js](https://nodejs.org) (ou Bun: troque `node` por `bun` em `.agents/hooks.json`) e [CodeGraph](https://www.npmjs.com/package/@colbymchenry/codegraph). Acrescente `memoria/` ao `.gitignore`.

## Diferenças em relação à versão do Claude Code

- O hook só distingue a sessão principal dos subagents, não qual subagent está chamando. Por isso, todos os subagents só escrevem no que estiver em `memoria/escopo.txt`.
- As travas do orquestrador ligam quando `memoria/escopo.txt` tem conteúdo. Se uma sessão normal for bloqueada, esvazie o arquivo.
- Testes no navegador usam o subagent nativo `browser`.
- Cada agente usa um nível de modelo, não um nome fixo (veja abaixo).

## Modelos

| Agente | `model:` | Rodou como, no teste |
|---|---|---|
| `orquestrador` | o do `--model` | Carbon |
| `revisor` | `inherit` | o mesmo do orquestrador |
| `implementador` | `pro` | Helium |
| `explorador`, `tester`, `docs-sync` | `flash` | Hydrogen |

O campo `model:` só aceita `inherit`, `flash` ou `pro`. Com um nome como `gemini-4-neon-high`, o `agy` deixa de registrar o agente. A ferramenta `invoke_subagent` aceita um argumento `Model`, mas no `agy` 1.6.3 ele não teve efeito. O modelo por trás de `pro` e `flash` pode mudar conforme a conta e a versão.

Para orquestrar e revisar com Neon, use `--model gemini-4-neon-high`. Neon e Carbon exigem plano pago; sem ele, rode sem `--model`.

O hook é uma trava de disciplina, não uma barreira de segurança: comandos de shell podem contorná-lo.
