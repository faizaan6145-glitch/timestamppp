// Writes the name FAIZAAN onto the GitHub contribution graph (letters only, no background).
// Builds history with `git fast-import` so thousands of dated commits take seconds.
// Usage: node generate.mjs <name> <email>
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const [authorName, authorEmail] = process.argv.slice(2);
if (!authorName || !authorEmail) throw new Error("usage: node generate.mjs <name> <email>");

const DAY = 86_400_000;
const COMMITS_PER_CELL = 30; // many commits -> darkest green on the graph
const NAME = "FAIZAAN";
const GAP = 1;
const WIDTH = 5;
const font = {
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  N: ["10001", "11001", "10101", "10101", "10011", "10001", "10001"],
};
const totalWeeks = NAME.length * WIDTH + (NAME.length - 1) * GAP;
const startWeek = Math.floor((53 - totalWeeks) / 2);

const now = Date.now();
const d = new Date(now);
const today = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const firstSunday = today - (52 * 7 + new Date(today).getUTCDay()) * DAY; // column 0, row 0

const cells = [];
let week = startWeek;
for (const ch of NAME) {
  font[ch].forEach((row, r) => [...row].forEach((v, c) => v === "1" && cells.push([week + c, r])));
  week += WIDTH + GAP;
}

const stamps = [];
for (const [w, r] of cells) {
  const day = firstSunday + (w * 7 + r) * DAY;
  if (day > today) continue;
  for (let i = 0; i < COMMITS_PER_CELL; i++) {
    stamps.push(Math.floor((day + 3_600_000 + Math.random() * (DAY - 7_200_000)) / 1000));
  }
}
stamps.sort((a, b) => a - b);

const readme = readFileSync("README.md", "utf8");
const script = readFileSync("generate.mjs", "utf8");
const lines = [];
const data = (s) => { const b = Buffer.from(s); return [`data ${b.length}`, b]; };
const who = (t) => `${authorName} <${authorEmail}> ${t} +0000`;
const out = [];
const push = (x) => out.push(typeof x === "string" ? Buffer.from(x + "\n") : Buffer.concat([x, Buffer.from("\n")]));

stamps.forEach((t, i) => {
  const msg = `FAIZAAN pixel ${new Date(t * 1000).toISOString()} (${i + 1}/${stamps.length})`;
  push("commit refs/heads/main");
  push(`mark :${i + 1}`);
  push(`author ${who(t)}`);
  push(`committer ${who(t)}`);
  const [h, b] = data(msg); push(h); push(b);
  if (i > 0) push(`from :${i}`);
  const body = JSON.stringify({ date: new Date(t * 1000).toISOString(), cell: NAME, commit: i + 1 }, null, 2) + "\n";
  push("M 644 inline data.json");
  { const [h2, b2] = data(body); push(h2); push(b2); }
  if (i === 0) {
    push("M 644 inline README.md"); { const [h2, b2] = data(readme); push(h2); push(b2); }
    push("M 644 inline generate.mjs"); { const [h2, b2] = data(script); push(h2); push(b2); }
  }
});

const gi = spawn("git", ["fast-import", "--quiet"], { stdio: ["pipe", "inherit", "inherit"] });
gi.stdin.end(Buffer.concat(out));
gi.on("exit", (code) => {
  console.log(`${stamps.length} commits on ${cells.length} cells, weeks ${startWeek}-${startWeek + totalWeeks - 1}`);
  process.exitCode = code;
});
