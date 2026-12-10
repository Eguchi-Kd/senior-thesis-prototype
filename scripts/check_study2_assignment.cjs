// 研究2の割付の確認スクリプト（docs/研究2_テスト組み込み計画_試行版.md 段階2）。
// 1,000人分の参加者コードを作り、次を確かめる：
//   1. 事前と事後で、同じテンプレートの双子が必ず逆の側（a/b）になる。遅延は事前と同じ側
//   2. どの段階でも出題対象（ACTIVE_TEMPLATES）がすべて1回ずつ出て、詐欺・安全が3問続かない
//   3. 同じコードからは同じ割付・同じ出題順が計算し直される（遅延テストの前提）
//   4. 事前と事後で出題順が違う人が大半である
//   5. 参加者コードの先頭がグループ番号で、parseParticipantCode で読み戻せる。各グループの学習条件が 2手口ずつ
//   6. ゲームの日割り：通常の /desk は今までどおり（6件・3日・ルールは日ごとに1つずつ追加）、
//      研究モードは組ごとに 練習＋2件＝1日、ルールは3つとも最初から
//   7. グループの自動割付：番号 0,1,2,3,4… が 1,2,3,4,1… になり、何人来ても各グループの人数の差が1以内。
//      カウンタに届かないときのランダムな割付も 1〜4 の範囲
// 使い方：node scripts/check_study2_assignment.cjs   （Node 22.6 以降。TypeScript を型消去でそのまま読み込む）
// 終了コード：不整合があれば 1。

const fs = require("node:fs");
const path = require("node:path");
const { registerHooks } = require("node:module");
const { pathToFileURL, fileURLToPath } = require("node:url");

const ROOT = path.resolve(__dirname, "..");

// "@/..." と拡張子なしの相対 import を、tsconfig の paths と同じ規則で .ts/.tsx に解決する
function probe(base) {
  for (const ext of ["", ".ts", ".tsx", "/index.ts"]) {
    const p = base + ext;
    if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let abs = null;
    if (specifier.startsWith("@/")) {
      abs = path.join(ROOT, specifier.slice(2));
    } else if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      abs = path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier);
    }
    if (abs) {
      const file = probe(abs);
      if (file && /\.tsx?$/.test(file)) {
        return { url: pathToFileURL(file).href, format: "module-typescript", shortCircuit: true };
      }
    }
    // main() が file: URL で直接読み込む .ts も ESM として扱う（package.json に type が無いための警告を避ける）
    if (specifier.startsWith("file:") && /\.tsx?$/.test(specifier)) {
      return { url: specifier, format: "module-typescript", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const failures = [];
function check(ok, label) {
  if (!ok) failures.push(label);
  return ok;
}

async function main() {
  const a = await import(pathToFileURL(path.join(ROOT, "lib/research2/assignment.ts")).href);
  const d = await import(pathToFileURL(path.join(ROOT, "lib/research2/design.ts")).href);
  const { STUDY2_TEMPLATES } = await import(pathToFileURL(path.join(ROOT, "lib/research2/items.ts")).href);

  // 乱数を固定してコードを作る（毎回同じ結果で確認するため）
  let seed = 12345;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

  let orderDiffers = 0;
  const sideCount = { a: 0, b: 0 };
  for (let i = 0; i < 1000; i++) {
    const group = (i % 4) + 1;
    const code = a.generateParticipantCode(group, rand);
    const parsed = a.parseParticipantCode(code.toLowerCase() + " ");
    check(parsed && parsed.code === code && parsed.group === group, `${code}：コードを読み戻せない`);

    const sets = {};
    for (const phase of ["pre", "post", "delayed"]) {
      const items = a.buildTestItems(code, phase);
      sets[phase] = items;
      check(items.length === a.ACTIVE_TEMPLATES.length, `${code} ${phase}：${items.length} 問`);
      check(new Set(items.map((x) => x.twinId)).size === a.ACTIVE_TEMPLATES.length, `${code} ${phase}：テンプレートの重複`);
      check(!a.hasRunOfThree(items.map((x) => x.isFraud)), `${code} ${phase}：詐欺・安全が3問続く`);
    }
    for (const t of a.ACTIVE_TEMPLATES) {
      const pre = sets.pre.find((x) => x.twinId === t.twinId).id;
      const post = sets.post.find((x) => x.twinId === t.twinId).id;
      const delayed = sets.delayed.find((x) => x.twinId === t.twinId).id;
      check(pre !== post, `${code} ${t.twinId}：事前と事後が同じ表層`);
      check(pre === delayed, `${code} ${t.twinId}：遅延が事前と違う表層`);
      sideCount[pre.endsWith("_a") ? "a" : "b"]++;
    }
    // 計算し直しても同じ
    const again = a.buildTestItems(code, "pre").map((x) => x.id).join(",");
    check(again === sets.pre.map((x) => x.id).join(","), `${code}：同じコードから同じ事前テストにならない`);
    if (sets.pre.map((x) => x.twinId).join() !== sets.post.map((x) => x.twinId).join()) orderDiffers++;

    // 学習条件：ゲーム2手口・資料2手口
    const conds = ["delivery", "family", "warning", "account"].map((t) => d.conditionForTactic(group, t));
    check(conds.filter((c) => c === "game").length === 2, `${code}：ゲームで学ぶ手口が2つでない`);
  }
  check(orderDiffers >= 990, `事前と事後で出題順が違う人が ${orderDiffers}/1000`);
  const ratio = sideCount.a / (sideCount.a + sideCount.b);
  check(ratio > 0.45 && ratio < 0.55, `事前に a を出す割合が ${ratio.toFixed(3)}（0.5 前後のはず）`);

  // グループの定義：1つ目と2つ目のブロックが別の方法・別の組
  for (const g of [1, 2, 3, 4]) {
    const [b1, b2] = d.blocksFor(g);
    check(b1.kind !== b2.kind && b1.set !== b2.set, `グループ ${g}：ブロックの組み合わせが不正`);
  }

  // 6. ゲームの日割り（通常と研究モード）
  const days = await import(pathToFileURL(path.join(ROOT, "lib/desk/days.ts")).href);
  const normal = days.buildDayPlans();
  check(normal.length === 3, `通常の日数が ${normal.length}（3 のはず）`);
  check(normal.map((p) => p.caseIds.join(",")).join("|") === "1,101|3,2|4,102", `通常の案件の並びが変わった：${normal.map((p) => p.caseIds).join("|")}`);
  normal.forEach((p, i) => {
    check(p.rules.length === i + 1 && p.rules.filter((r) => r.isNew).length === 1 && !p.allRules, `通常の ${i + 1} 日目のルールが日ごとの追加になっていない`);
    check(p.practiceFirst === (i === 0), `通常の ${i + 1} 日目の練習の有無が違う`);
  });
  for (const setId of ["A", "B"]) {
    const plans = days.buildDayPlans(d.SETS[setId].scenarios, true);
    check(plans.length === 1 && plans[0].caseIds.length === 2 && plans[0].practiceFirst, `研究モード 組${setId}：練習＋2件＝1日になっていない`);
    check(plans[0].rules.length === 3 && plans[0].rules.every((r) => !r.isNew) && plans[0].allRules, `研究モード 組${setId}：ルールが3つとも最初から出ていない`);
  }

  // 7. 研修修了のタイプ診断：調べ方だけで判定し、正誤では変わらない
  const ps = await import(pathToFileURL(path.join(ROOT, "lib/research2/playStyle.ts")).href);
  const T = ps.PLAY_STYLE_THRESHOLDS;
  const log = (scenarioId, comparisons, rtMs, confidence, correct) => ({
    scenarioId,
    comparisons: Array.from({ length: comparisons }, () => ({ removed: false })),
    rtMs,
    confidence,
    correct,
  });
  const many = T.manyComparisons + 1;
  const few = Math.max(0, T.manyComparisons - 1);
  const slow = T.slowMs + 10_000;
  const fast = Math.max(1_000, T.slowMs - 10_000);
  const cases = [
    [many, slow, "carefulChecker"],
    [many, fast, "quickChecker"],
    [few, slow, "observer"],
    [few, fast, "intuitive"],
  ];
  for (const [c, rt, want] of cases) {
    const r = ps.diagnosePlayStyle([log(0, 0, 999_999, 1, false), log(1, c, rt, 5, true), log(101, c, rt, 4, true)]);
    check(r && r.id === want && r.cases === 2, `タイプ診断：照合 ${c}・時間 ${rt}ms → ${want}（結果 ${r?.id}）`);
    const flipped = ps.diagnosePlayStyle([log(1, c, rt, 5, false), log(101, c, rt, 4, false)]);
    check(flipped.id === r.id, `タイプ診断：正誤を変えても結果が同じ（${want}）`);
  }
  check(ps.diagnosePlayStyle([log(0, 3, 1000, 3, true)]) === null, "タイプ診断：練習だけなら null");
  const removed = ps.diagnosePlayStyle([{ ...log(1, 0, fast, 3, true), comparisons: [{ removed: true }, { removed: true }, { removed: true }] }]);
  check(removed.avgComparisons === 0, "タイプ診断：トレイから外した照合は数えない");

  // 7. グループの自動割付（来た順）
  const firstEight = Array.from({ length: 8 }, (_, i) => d.groupForSlot(i)).join("");
  check(firstEight === "12341234", `自動割付：番号 0〜7 → グループ ${firstEight}`);
  let worstGap = 0;
  for (let n = 1; n <= 200; n++) {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) counts[d.groupForSlot(i) - 1]++;
    worstGap = Math.max(worstGap, Math.max(...counts) - Math.min(...counts));
  }
  check(worstGap <= 1, `自動割付：1〜200人のどの人数でも、グループの人数の差が1以内（最大 ${worstGap}）`);
  const randoms = Array.from({ length: 2000 }, () => d.randomGroup());
  check(randoms.every((g) => d.isGroup(g)) && [1, 2, 3, 4].every((g) => randoms.includes(g)), "自動割付：ランダムな割付は 1〜4 だけで、4つとも出る");

  if (failures.length > 0) {
    console.error(`不整合 ${failures.length} 件（先頭10件）：`);
    for (const f of failures.slice(0, 10)) console.error(`  - ${f}`);
    process.exit(1);
  }
  console.log(`割付 OK：1,000人 × 事前・事後・遅延。事前と事後で出題順が違う人 ${orderDiffers}/1000、事前の a の割合 ${ratio.toFixed(3)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
