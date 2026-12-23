// PreToolUse do Codex (apply_patch). O payload não identifica o subagent, então as regras valem para todos:
// - sempre: nada de .env* nem arquivos fora do projeto
// - com memoria/escopo.txt preenchido: só memoria/** e o que estiver listado nele
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

const bloquear = (msg) => {
  process.stderr.write(`guard: ${msg}\n`);
  process.exit(2);
};
const norm = (p) => p.split(path.sep).join("/").toLowerCase();

try {
  const payload = JSON.parse(readFileSync(0, "utf8").replace(/^\uFEFF/, ""));
  const patch = String(payload.tool_input?.command || "");
  const cwd = path.resolve(payload.cwd || process.cwd());

  // Raiz do projeto: a primeira pasta, subindo a partir do cwd, que tenha .codex/.
  let raiz = cwd;
  while (!existsSync(path.join(raiz, ".codex")) && path.dirname(raiz) !== raiz) raiz = path.dirname(raiz);
  if (!existsSync(path.join(raiz, ".codex"))) raiz = cwd;

  const alvos = [...patch.matchAll(/^\*\*\* (?:Add File|Update File|Delete File|Move to): (.+)$/gm)].map((m) => m[1].trim());
  if (!alvos.length) bloquear("não consegui identificar os arquivos do patch");

  const arq = path.join(raiz, "memoria", "escopo.txt");
  const escopo = existsSync(arq) ? readFileSync(arq, "utf8").trim() : "";
  const permitidos = escopo
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/^\.\//, "").toLowerCase())
    .filter((l) => l && !l.startsWith("#"));

  for (const alvo of alvos) {
    const rel = norm(path.relative(raiz, path.resolve(cwd, alvo)));
    if (rel === ".." || rel.startsWith("../") || path.isAbsolute(rel)) bloquear(`${alvo} está fora do projeto`);
    if (path.basename(rel).startsWith(".env")) bloquear(`${rel}: arquivos .env são protegidos`);
    if (!escopo || rel.startsWith("memoria/")) continue;
    const ok = permitidos.some((p) => (p.endsWith("/**") ? rel.startsWith(p.slice(0, -2)) : rel === p));
    if (!ok) bloquear(`${rel} não está em memoria/escopo.txt`);
  }
  process.exit(0);
} catch (e) {
  bloquear(`erro no hook (${e.message})`);
}
