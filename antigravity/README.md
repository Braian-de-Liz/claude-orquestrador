# Orquestrador para Antigravity

Versão do orquestrador para o Google Antigravity (testada em parte com o CLI `agy` 1.6.2 no Windows).

## Instalação

Copie a pasta `.agents` para a raiz do seu projeto (se já houver `.agents/hooks.json`, junte os blocos) e rode, na raiz:

```sh
agy --agent orquestrador
```

Requer [Node.js](https://nodejs.org) (ou Bun: troque `node` por `bun` em `.agents/hooks.json`) e [CodeGraph](https://www.npmjs.com/package/@colbymchenry/codegraph). Acrescente `memoria/` ao `.gitignore`.

## Diferenças em relação à versão do Claude Code

- O hook só distingue a sessão principal dos subagents, não qual subagent está chamando. Por isso, todos os subagents só escrevem no que estiver em `memoria/escopo.txt`.
- As travas do orquestrador ligam quando `memoria/escopo.txt` tem conteúdo. Se uma sessão normal for bloqueada, esvazie o arquivo.
- Testes no navegador usam o subagent nativo `browser`.
- Os modelos são `pro` e `flash`.

O hook é uma trava de disciplina, não uma barreira de segurança: comandos de shell podem contorná-lo.
