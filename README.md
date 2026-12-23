# Orquestrador para Claude Code

Um agente que planeja, delega e decide. Ele não implementa: divide o objetivo em etapas, entrega cada uma a um subagent e só a marca como concluída depois de uma verificação independente.

## Agentes

| Agente | Modelo | Papel |
|---|---|---|
| `orquestrador` | opus | Planeja, delega e decide |
| `explorador` | haiku | Lê o código e devolve um mapa curto |
| `implementador` | sonnet | Implementa uma etapa |
| `revisor` | sonnet | Verifica a entrega sem saber como foi feita |
| `tester` | sonnet | Roda a suíte e testa fluxos no navegador |
| `docs-sync` | haiku | Mantém a documentação alinhada ao código |

Fluxo: plano em `memoria/plano.md` → `implementador` → `revisor` → `tester` (se houver tela).

## Pré-requisitos

- [Claude Code](https://code.claude.com/docs)
- [Node.js](https://nodejs.org) **ou** [Bun](https://bun.sh), para o hook (veja [Usar Bun no lugar do Node](#usar-bun-no-lugar-do-node))
- [CodeGraph](https://www.npmjs.com/package/@colbymchenry/codegraph): `npm install -g @colbymchenry/codegraph`
- Claude in Chrome, só para as etapas com teste no navegador
- Opcional: `graphify`, usado pelos agentes se o projeto já tiver `graphify-out/`

## Instalação

Copie a pasta `.claude` para a raiz do seu projeto. Se o projeto já tiver um `.claude/settings.json`, não o sobrescreva: acrescente a ele o bloco `PreToolUse` deste repositório.

Depois, na raiz do projeto:

```sh
claude --agent orquestrador
```

Para tarefas pequenas (um arquivo, uma pergunta), use uma sessão normal.

Acrescente `memoria/` ao `.gitignore` do seu projeto. É lá que o orquestrador guarda o plano (`plano.md`), os arquivos liberados em cada rodada (`escopo.txt`) e as saídas longas (`saidas/`).

## Usar Bun no lugar do Node

O hook também pode rodar com o Bun. O `guard.mjs` não muda: em `.claude/settings.json`, troque apenas o `command`:

```json
"command": "bun",
"args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"],
```

No Windows, o `bun` precisa ser o executável (`bun.exe`). Se ele foi instalado via `npm`, o que existe no PATH é um atalho `.cmd`, que essa forma de hook não consegue executar: use o instalador oficial do Bun ou informe o caminho completo do `bun.exe`.

## O que o hook faz

`.claude/hooks/guard.mjs` roda antes de cada leitura, escrita e comando de shell:

| Quem | Pode ler | Pode escrever |
|---|---|---|
| `orquestrador` | `memoria/` e `docs/` | `memoria/` |
| `implementador` | tudo | `memoria/saidas/` e o que estiver em `memoria/escopo.txt` |
| demais agentes e sessão normal | tudo | dentro do projeto, menos `.env*` |

**Atenção:** o hook também vale para sessões normais no projeto. Com ele instalado, `Write` e `Edit` em arquivos `.env*` ou fora do projeto são bloqueados.

O hook é uma trava de disciplina, não uma barreira de segurança. As regras para comandos de shell são baseadas em padrões de texto e podem ser contornadas.

## Como adaptar

- **Modelos:** altere `model` e `effort` no início de cada arquivo em `.claude/agents/`.
- **Pastas externas:** preencha `externasLiberadas` em `guard.mjs`.
- **Limite de tentativas:** o orquestrador para após 8 delegações ao implementador; o número está em `orquestrador.md`.
- **Depuração do hook:** crie `memoria/saidas/.guard-debug` para registrar cada chamada em `memoria/saidas/hook-payload.jsonl`.
