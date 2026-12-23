// PreToolUse (Write|Edit|Read|Bash|PowerShell): restringe onde cada agente do fluxo de orquestração pode ler/escrever.
// - sem agent_type (sessão normal): não interfere em Read/Bash/PowerShell; em Write|Edit só bloqueia .env e fora do projeto
// - orquestrador: só lê memoria/** ou docs/** (qualquer outra leitura deve ser delegada ao explorador); só escreve memoria/**
// - implementador: memoria/saidas/** e os arquivos listados em memoria/escopo.txt
// - qualquer outro agente (general-purpose, plugins, revisor): não interfere em Read/Bash/PowerShell; em Write|Edit só bloqueia .env e fora do projeto
// Criar memoria/saidas/.guard-debug liga o registro do payload em memoria/saidas/hook-payload.jsonl.
import { readFileSync, appendFileSync, existsSync } from "node:fs";
import path from "node:path";

const bloquear = (msg) => {
  process.stderr.write(`guard: ${msg}\n`);
  process.exit(2);
};

let payload;
try {
  payload = JSON.parse(readFileSync(0, "utf8").replace(/^﻿/, ""));
} catch (e) {
  bloquear(`payload ilegível (${e.message}); remova o hook de .claude/settings.json se isso persistir`);
}

const raiz = path.resolve(process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd());
const norm = (p) => p.split(path.sep).join("/").replace(/^\.\//, "").toLowerCase();

if (existsSync(path.join(raiz, "memoria", "saidas", ".guard-debug"))) {
  appendFileSync(path.join(raiz, "memoria", "saidas", "hook-payload.jsonl"), JSON.stringify(payload) + "\n");
}

const agente = payload.agent_type;
const toolName = payload.tool_name;

if (toolName === "Bash" || toolName === "PowerShell") {
  if (agente !== "orquestrador") process.exit(0);
  const cmd = String(payload.tool_input?.command || "");
  const cmdLower = cmd.toLowerCase();

  // Permite comandos do codegraph sem interferir.
  const isCodegraphOnly = /^\s*(cd\s+[^;&|]+(&&|;)\s*)?codegraph\b/i.test(cmd);
  if (isCodegraphOnly) process.exit(0);

  // Bloqueia git show (lê diffs/conteúdo completo de arquivos).
  if (/(^|[;&|]\s*)git\s+show\b/i.test(cmd)) {
    bloquear(`orquestrador não deve usar 'git show' para ler código; delegue ao explorador`);
  }

  // Permite git diff apenas em modo resumo (--stat, --name-only, --name-status, --shortstat).
  const gitDiffMatch = cmd.match(/(^|[;&|]\s*)git\s+diff\b([^;&|]*)/i);
  if (gitDiffMatch) {
    const args = gitDiffMatch[2] || "";
    if (!/(^|\s)--(stat|name-only|name-status|shortstat)\b/i.test(args)) {
      bloquear(`orquestrador só pode usar 'git diff --stat/--name-only/--name-status'; para ler diff de código, delegue ao explorador`);
    }
  }

  // Bloqueia leitura de arquivos fora de memoria/ ou docs/ via utilitários de shell.
  const temLeitor = /(^|[;&|]\s*)(cat|head|tail|sed|awk|grep|rg|more|less|type|get-content|gc|select-string|sls)\b/i.test(cmd);
  if (temLeitor) {
    if (/(^|[\s"'/\\])\.env(\.[\w-]+)?($|[\s"'/\\])/i.test(cmdLower)) {
      bloquear(`orquestrador não pode ler arquivos .env via shell`);
    }
    const isHeredocMemoria = /^\s*(cd\s+[^;&|]+(&&|;)\s*)?cat\s*>>\s*["']?memoria\/[\w./-]+["']?\s*<</i.test(cmd);
    const isSedInPlaceMemoria = /^\s*(cd\s+[^;&|]+(&&|;)\s*)?sed\s+-i\b.*memoria\/[\w./-]+["']?\s*$/i.test(cmd.split(/[;&|]/)[0].includes("cd ") ? cmd.split(/&&|;/).slice(1).join(";") : cmd);
    if (!isHeredocMemoria && !isSedInPlaceMemoria) {
      const semMemoriaOuDocs = cmdLower.replace(/(memoria|docs)\/[\w./-]+/g, "");
      const alvoArquivo = /[\w./\\-]+\.[a-z0-9]{1,10}\b/i;
      if (alvoArquivo.test(semMemoriaOuDocs)) {
        bloquear(`orquestrador só pode ler memoria/ ou docs/ via shell; delegue qualquer outra leitura ao explorador`);
      }
    }
  }

  process.exit(0);
}

const alvo = payload.tool_input?.file_path;
if (!alvo) process.exit(0);

const rel = norm(path.relative(raiz, path.resolve(raiz, alvo)));
// Pastas externas liberadas para leitura/escrita além da raiz do projeto.
// Adicione caminhos absolutos na lista, ex.: ["/home/voce/outro-projeto"].
const externasLiberadas = [].map((p) => norm(path.resolve(p)));
const absAlvo = norm(path.resolve(raiz, alvo));
const externaBase = externasLiberadas.find((d) => absAlvo === d || absAlvo.startsWith(d + "/"));
const emExterna = Boolean(externaBase);

const podeLerOrquestrador = (r) => r.startsWith("memoria/") || r.startsWith("docs/");

if (payload.tool_name === "Read") {
  if (agente !== "orquestrador") process.exit(0);
  const relExterna = externaBase ? norm(path.relative(externaBase, absAlvo)) : "";
  const permitido =
    (!rel.startsWith("../") && !path.isAbsolute(rel) && podeLerOrquestrador(rel)) ||
    (emExterna && podeLerOrquestrador(relExterna));
  if (!permitido) {
    bloquear(`orquestrador só pode ler memoria/ ou docs/ (tentou ${rel}); delegue qualquer outra leitura ao explorador`);
  }
  process.exit(0);
}

if (!emExterna && (rel.startsWith("../") || path.isAbsolute(rel))) bloquear(`${alvo} está fora do projeto`);

if (path.basename(rel).startsWith(".env")) bloquear(`${rel}: arquivos .env são protegidos`);

if (!agente) process.exit(0);

const emMemoria = rel.startsWith("memoria/");
const emSaidas = rel.startsWith("memoria/saidas/");

if (agente === "orquestrador") {
  if (!emMemoria) bloquear(`orquestrador só escreve em memoria/ (tentou ${rel})`);
  process.exit(0);
}

if (agente === "implementador") {
  if (emSaidas) process.exit(0);
  const arq = path.join(raiz, "memoria", "escopo.txt");
  const permitidos = existsSync(arq)
    ? readFileSync(arq, "utf8").split(/\r?\n/).map((l) => norm(l.trim())).filter((l) => l && !l.startsWith("#"))
    : [];
  const ok = permitidos.some((p) => (p.endsWith("/**") ? rel.startsWith(p.slice(0, -2)) : rel === p));
  if (!ok) bloquear(`${rel} não está em memoria/escopo.txt; peça ao orquestrador para incluí-lo`);
  process.exit(0);
}

process.exit(0);
