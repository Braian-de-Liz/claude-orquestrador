// PreToolUse do Antigravity. No Antigravity os hooks "falham abertos": para bloquear é preciso
// sair com código 0 e imprimir {"decision":"deny"}. Exit 2 ou exceção deixam a chamada passar.
//
// O payload não diz QUAL subagent está chamando, só se é a sessão principal ou um subagent.
// - sempre: ninguém escreve em .env* nem fora do projeto
// - com memoria/escopo.txt preenchido (orquestração ativa):
//     sessão principal: lê só memoria/ e docs/; escreve só memoria/
//     subagents: escrevem só memoria/saidas/ e o que estiver em memoria/escopo.txt
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// Pastas externas liberadas além da raiz do projeto, ex.: ["/home/voce/outro-projeto"].
const externasLiberadas = [];

const responder = (obj) => {
  process.stdout.write(JSON.stringify(obj));
  process.exit(0);
};
const bloquear = (msg) => responder({ decision: "deny", reason: `guard: ${msg}` });
const liberar = () => responder({});

const norm = (p) => p.split(path.sep).join("/").toLowerCase();
const dentro = (alvo, base) => alvo === base || alvo.startsWith(base + "/");

try {
  const payload = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
  const nome = payload.toolCall?.name;
  const args = payload.toolCall?.args || {};
  const raiz = path.resolve(payload.workspacePaths?.[0] || payload.cwd);
  const principal = !payload.rootConversationId || payload.conversationId === payload.rootConversationId;

  const arqEscopo = path.join(raiz, "memoria", "escopo.txt");
  const escopo = existsSync(arqEscopo) ? readFileSync(arqEscopo, "utf8").trim() : "";
  const ativo = escopo.length > 0;

  if (nome === "run_command") {
    if (!ativo || !principal) liberar();
    checarComando(String(args.CommandLine || ""));
    liberar();
  }

  if (!["read_file", "write_file", "edit_file"].includes(nome)) liberar();

  const alvo = args.Path || args.TargetFile || args.AbsolutePath;
  if (!alvo) bloquear(`não encontrei o caminho do arquivo na chamada de ${nome}`);

  const abs = path.resolve(payload.cwd || raiz, alvo);
  const absN = norm(abs);
  // Artefatos internos do Antigravity (planos, resultados) ficam fora do projeto.
  if (payload.artifactDirectoryPath && dentro(absN, norm(path.resolve(payload.artifactDirectoryPath)))) liberar();

  const externa = externasLiberadas.map((d) => norm(path.resolve(d))).find((d) => dentro(absN, d));
  const rel = externa ? absN.slice(externa.length + 1) : norm(path.relative(raiz, abs));
  const fora = !externa && (rel === ".." || rel.startsWith("../") || path.isAbsolute(rel));

  if (nome === "read_file") {
    if (ativo && principal && (fora || !(rel.startsWith("memoria/") || rel.startsWith("docs/")))) {
      bloquear(`orquestrador só lê memoria/ ou docs/; delegue ao explorador (ou esvazie memoria/escopo.txt se não há orquestração)`);
    }
    liberar();
  }

  if (fora) bloquear(`${alvo} está fora do projeto`);
  if (path.basename(rel).startsWith(".env")) bloquear(`${rel}: arquivos .env são protegidos`);
  if (!ativo) liberar();

  if (principal) {
    if (!rel.startsWith("memoria/")) bloquear(`orquestrador só escreve em memoria/ (tentou ${rel})`);
    liberar();
  }

  if (rel.startsWith("memoria/saidas/")) liberar();
  const permitidos = escopo
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^\.\//, "").toLowerCase())
    .filter((l) => l && !l.startsWith("#"));
  const ok = permitidos.some((p) => (p.endsWith("/**") ? rel.startsWith(p.slice(0, -2)) : rel === p));
  if (!ok) bloquear(`${rel} não está em memoria/escopo.txt; peça ao orquestrador para incluí-lo`);
  liberar();
} catch (e) {
  bloquear(`erro no hook (${e.message})`);
}

// Trava de disciplina baseada em texto; pode ser contornada.
function checarComando(cmd) {
  if (/^\s*codegraph\b[^;&|]*$/i.test(cmd)) return;
  if (/(^|[;&|]\s*)git\s+show\b/i.test(cmd)) bloquear(`não use 'git show'; delegue ao explorador`);
  const diff = cmd.match(/(^|[;&|]\s*)git\s+diff\b([^;&|]*)/i);
  if (diff && !/(^|\s)--(stat|name-only|name-status|shortstat)\b/i.test(diff[2])) {
    bloquear(`só 'git diff --stat/--name-only/--name-status'; delegue ao explorador`);
  }
  if (!/(^|[;&|]\s*)(cat|head|tail|sed|awk|grep|rg|more|less|type|findstr|get-content|gc|select-string|sls)\b/i.test(cmd)) return;
  const resto = cmd.toLowerCase().replace(/\\/g, "/").replace(/(memoria|docs)\/[\w./-]+/g, "");
  if (/[\w./-]*\.[a-z0-9]{1,10}\b/i.test(resto)) {
    bloquear(`orquestrador só lê memoria/ ou docs/ pelo shell; delegue ao explorador`);
  }
}
