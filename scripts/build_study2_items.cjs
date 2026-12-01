// 研究2のテスト問題（docs/研究2_テスト問題_v0.json）から lib/research2/items.ts を生成する。手で写さない。
// 生成前に問題の構造を検査し、1つでも違反があれば何も書かずに終了コード 1 で止める。
//   - 16テンプレート、4手口 ×（詐欺2＋安全2）
//   - 各テンプレートに双子 a / b
//   - 控え（docLines）は1〜3行、通知の本文は60字以内（docs/研究2_テスト形式設計.md §2）
//   - 決め手の正解集合（clueAnswer）が実在する行・項目を指す
// 使い方：node scripts/build_study2_items.cjs          … 検査して生成
//         node scripts/build_study2_items.cjs --check  … 検査だけ（生成済みのファイルと内容が一致するかも確かめる）

const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "docs", "研究2_テスト問題_v0.json");
const OUT = path.join(ROOT, "lib", "research2", "items.ts");

const TACTICS = ["delivery", "family", "warning", "account"];
const MAX_DOC_LINES = 3;
const MAX_BODY_CHARS = 60;

function validate(data) {
  const errors = [];
  const templates = data.templates;
  if (!Array.isArray(templates)) return ["templates が配列ではない"];
  if (templates.length !== 16) errors.push(`テンプレート数が ${templates.length}（16 のはず）`);

  const seen = new Set();
  for (const tactic of TACTICS) {
    const ts = templates.filter((t) => t.tactic === tactic);
    const fraud = ts.filter((t) => t.isFraud === true).length;
    const safe = ts.filter((t) => t.isFraud === false).length;
    if (fraud !== 2 || safe !== 2) errors.push(`手口 ${tactic}：詐欺 ${fraud}・安全 ${safe}（2・2 のはず）`);
  }
  for (const t of templates) {
    const where = t.twinId ?? "(twinId なし)";
    if (!t.twinId) errors.push(`${where}：twinId がない`);
    if (seen.has(t.twinId)) errors.push(`${where}：twinId が重複`);
    seen.add(t.twinId);
    if (!TACTICS.includes(t.tactic)) errors.push(`${where}：未知の手口 ${t.tactic}`);
    if (typeof t.isFraud !== "boolean") errors.push(`${where}：isFraud が真偽値でない`);
    if (typeof t.rule !== "string" || !t.rule) errors.push(`${where}：rule（答え合わせの説明）がない`);
    for (const side of ["a", "b"]) {
      const tw = t.twins?.[side];
      const at = `${where}/${side}`;
      if (!tw) {
        errors.push(`${at}：双子がない`);
        continue;
      }
      const lines = tw.docLines;
      if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_DOC_LINES) errors.push(`${at}：控えが ${lines?.length} 行（1〜${MAX_DOC_LINES} 行）`);
      const n = tw.notification ?? {};
      for (const k of ["sender", "body", "time"]) if (typeof n[k] !== "string" || !n[k]) errors.push(`${at}：通知の ${k} がない`);
      if ([...(n.body ?? "")].length > MAX_BODY_CHARS) errors.push(`${at}：本文が ${[...n.body].length} 字（${MAX_BODY_CHARS} 字以内）`);
      const clues = tw.clueAnswer;
      if (!Array.isArray(clues) || clues.length === 0) errors.push(`${at}：決め手の正解集合が空`);
      for (const c of clues ?? []) {
        const m = /^doc:(\d+)$/.exec(c);
        if (m) {
          if (Number(m[1]) >= (lines?.length ?? 0)) errors.push(`${at}：決め手 ${c} の行がない`);
        } else if (c === "notif:url") {
          if (!n.url) errors.push(`${at}：決め手 notif:url だがリンクがない`);
        } else if (!["notif:sender", "notif:body", "notif:time"].includes(c)) {
          errors.push(`${at}：未知の決め手 ${c}`);
        }
      }
    }
  }
  return errors;
}

// 画面と分析に使う項目だけを写す（作成の経緯・監査メモなどは載せない）
function toItems(data) {
  return data.templates.map((t) => ({
    twinId: t.twinId,
    tactic: t.tactic,
    isFraud: t.isFraud,
    rule: t.rule,
    twins: Object.fromEntries(
      ["a", "b"].map((side) => {
        const tw = t.twins[side];
        const n = tw.notification;
        return [
          side,
          {
            id: `${t.twinId}_${side}`,
            docLines: tw.docLines,
            notification: { sender: n.sender, body: n.body, ...(n.url ? { url: n.url } : {}), time: n.time },
            clueAnswer: tw.clueAnswer,
          },
        ];
      }),
    ),
  }));
}

function render(items) {
  return [
    "// このファイルは scripts/build_study2_items.cjs が docs/研究2_テスト問題_v0.json から生成する。手で編集しない。",
    "// 問題を直すときは JSON を直してから `node scripts/build_study2_items.cjs` を実行し、lib/research2/version.ts の版を上げる。",
    "",
    'import type { Study2Template } from "./types";',
    "",
    `export const STUDY2_TEMPLATES: Study2Template[] = ${JSON.stringify(items, null, 2)};`,
    "",
  ].join("\n");
}

function main() {
  const checkOnly = process.argv.includes("--check");
  const data = JSON.parse(fs.readFileSync(SRC, "utf8"));
  const errors = validate(data);
  if (errors.length > 0) {
    console.error(`問題の検査でエラー ${errors.length} 件：`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }
  const text = render(toItems(data));
  if (checkOnly) {
    const current = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
    if (current !== text) {
      console.error("lib/research2/items.ts が JSON と一致しない。node scripts/build_study2_items.cjs で生成し直す");
      process.exit(1);
    }
    console.log("検査 OK：16テンプレート・双子 a/b・字数・決め手、生成済みファイルも一致");
    return;
  }
  fs.writeFileSync(OUT, text, "utf8");
  console.log(`検査 OK。${path.relative(ROOT, OUT)} を生成した（16テンプレート × 双子 a/b）`);
}

main();
