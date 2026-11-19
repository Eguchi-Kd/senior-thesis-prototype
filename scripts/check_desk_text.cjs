// 照合型ゲーム（/desk）のデータ層の確認スクリプト。
// 1. 6シナリオ＋練習を Case に変換し、資料・通知・hint・explanation・learningPoint・keyPoints の文面が
//    元の scenarios/*.ts と1文字も違わないことを確かめる（研究1との比較の前提）。
// 2. keyPairs.ts の targetIndex と決め手の組が、実際の行・項目を指していることを確かめる。
// 3. scoring.ts の増減が設計書 §3.4 の表どおりであること、days.ts の日割りが6件を1回ずつ含むことを確かめる。
// 4. caseState.ts（案件画面の reducer）を机上で動かし、決め手の照合の判定・履歴上限・判定前に正誤を持たないことを確かめる。
// 使い方：node scripts/check_desk_text.cjs   （Node 22.6 以降。TypeScript を型消去でそのまま読み込む。新しい依存は入れない）
// 終了コード：差分や不整合があれば 1。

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

// FieldRef が指す文字列を Case から取り出す（無ければ undefined）
function resolveRef(c, ref) {
  if (ref.side === "doc") {
    const d = c.documents.find((x) => x.docId === ref.docId);
    return d?.lines[ref.line]?.text;
  }
  return c.notifications[ref.notifIndex]?.[ref.field];
}

function checkScenario(scenario, toCase, joinDocument, spec) {
  const tag = `S${scenario.id}`;
  const c = toCase(scenario);

  // 資料：行に分けて戻すと元の content と同一か
  const docs = scenario.objects.filter((o) => typeof o.content === "string");
  check(c.documents.length === docs.length, `${tag} 資料の枚数 ${c.documents.length} ≠ ${docs.length}`);
  for (const o of docs) {
    const d = c.documents.find((x) => x.docId === o.id);
    check(!!d, `${tag} 資料 ${o.id} が変換されていない`);
    if (!d) continue;
    check(d.label === o.label, `${tag} 資料 ${o.id} のラベルが違う`);
    check(joinDocument(d) === o.content, `${tag} 資料 ${o.id} の文面が元と違う`);
  }

  // 通知：件数と各項目が同一か
  const phone = scenario.objects.find((o) => o.id === "smartphone").content;
  check(c.notifications.length === phone.length, `${tag} 通知の件数 ${c.notifications.length} ≠ ${phone.length}`);
  phone.forEach((n, i) => {
    const m = c.notifications[i];
    for (const f of ["type", "sender", "senderAddress", "body", "url", "timestamp"]) {
      check(m?.[f] === n[f], `${tag} 通知[${i}].${f} が元と違う`);
    }
    check(m?.isTarget === (i === spec.targetIndex), `${tag} 通知[${i}].isTarget が targetIndex と合わない`);
  });

  // 解説・ヒント等
  check(c.hint === scenario.hint, `${tag} hint が違う`);
  check(c.explanation === scenario.explanation, `${tag} explanation が違う`);
  check(c.learningPoint === scenario.learningPoint, `${tag} learningPoint が違う`);
  check(JSON.stringify(c.keyPoints) === JSON.stringify(scenario.keyPoints), `${tag} keyPoints が違う`);
  check(c.cardEmoji === scenario.cardEmoji, `${tag} cardEmoji が違う`);
  check(c.isFraud === scenario.isFraud && c.difficulty === scenario.difficulty && c.title === scenario.title, `${tag} isFraud/difficulty/title が違う`);

  // 判定対象と決め手の組
  check(spec.targetIndex >= 0 && spec.targetIndex < phone.length, `${tag} targetIndex ${spec.targetIndex} が範囲外`);
  if (scenario.id === 0) {
    check(c.keyPair === null, `${tag} 練習に決め手がある`);
  } else {
    check(c.keyPair !== null, `${tag} 決め手が未定義`);
    if (c.keyPair) {
      c.keyPair.docSide.forEach((ref, i) => {
        const text = resolveRef(c, ref);
        check(text !== undefined, `${tag} 決め手 docSide[${i}] が存在しない行を指す`);
        check(typeof text === "string" && text.includes(spec.expect.doc[i]), `${tag} 決め手 docSide[${i}] に「${spec.expect.doc[i]}」が無い：${JSON.stringify(text)}`);
      });
      c.keyPair.notifSide.forEach((ref, i) => {
        const text = resolveRef(c, ref);
        check(ref.notifIndex === spec.targetIndex, `${tag} 決め手 notifSide[${i}] が相談された通知以外を指す`);
        check(text !== undefined, `${tag} 決め手 notifSide[${i}] が存在しない項目を指す`);
        check(typeof text === "string" && text.includes(spec.expect.notif[i]), `${tag} 決め手 notifSide[${i}] に「${spec.expect.notif[i]}」が無い：${JSON.stringify(text)}`);
      });
    }
  }

  const target = c.notifications[spec.targetIndex];
  console.log(
    `${tag.padEnd(5)} ${scenario.title.padEnd(14, "　")} 資料${c.documents.length} 通知${c.notifications.length} 対象=[${spec.targetIndex}] ${target.sender}` +
      `  決め手 ${c.keyPair ? `${c.keyPair.docSide.length}×${c.keyPair.notifSide.length}` : "なし"}`,
  );
}

function checkScoring(scoring) {
  const rows = [
    // [isFraud, decision, confidence, hintUsed, 期待 delta, 説明]
    [true, "report", 3, false, 10, "詐欺を止めた（正解）"],
    [false, "ignore", 3, false, 10, "本物を通した（正解）"],
    [true, "ignore", 3, false, -5, "見逃し"],
    [false, "report", 3, false, -5, "止めすぎ"],
    [true, "report", 5, false, 12, "高確信で正解 +2"],
    [true, "ignore", 4, false, -7, "高確信で不正解 −2"],
    [true, "report", 3, true, 7, "ヒント −3"],
    [false, "report", 5, true, -10, "止めすぎ・高確信・ヒント"],
  ];
  for (const [isFraud, decision, confidence, hintUsed, expected, label] of rows) {
    const r = scoring.scoreCase({ isFraud, decision, confidence, hintUsed });
    check(r.delta === expected, `採点 ${label}: ${r.delta} ≠ ${expected}`);
  }
  check(scoring.decideEnding(scoring.ENDING_HIGH_MIN) === "high", "結末 high の閾値");
  check(scoring.decideEnding(scoring.ENDING_HIGH_MIN - 1) === "mid", "結末 mid の上端");
  check(scoring.decideEnding(scoring.ENDING_MID_MIN) === "mid", "結末 mid の閾値");
  check(scoring.decideEnding(scoring.ENDING_MID_MIN - 1) === "low", "結末 low の上端");
  check(scoring.SCORE_MISS === scoring.SCORE_FALSE_ALARM, "見逃しと止めすぎの減点が同じ");
  console.log(`採点  ${rows.length}通り一致、結末の閾値 high≥${scoring.ENDING_HIGH_MIN} / mid≥${scoring.ENDING_MID_MIN}`);
}

function checkDays(days, allIds) {
  const plans = days.buildDayPlans();
  const ids = plans.flatMap((p) => p.caseIds);
  check(plans.length === 3, `日数 ${plans.length} ≠ 3`);
  check(ids.length === allIds.length && allIds.every((id) => ids.includes(id)), "日割りが6件を1回ずつ含まない");
  check(plans[0].practiceFirst && !plans[1].practiceFirst, "練習は1日目だけ");
  plans.forEach((p) => {
    check(p.rules.length === p.day, `${p.day}日目のルール数 ${p.rules.length}`);
    check(p.rules.filter((r) => r.isNew).length === 1, `${p.day}日目の NEW ルールが1つでない`);
    // 各日に詐欺と安全を混ぜる（既定の順番の方針）
  });
  console.log(`日割り ${plans.map((p) => `${p.day}日目[${p.caseIds.join(",")}]`).join(" ")}`);
}

// 案件画面の reducer を机上で動かし、決め手の照合をした/しなかったが正しく判定されること、
// 判定前に正誤が状態に含まれないこと、履歴の上限（表示10件・ログ全件）を確かめる
function checkCaseState(caseState, keyPairs, toCase, scenarios) {
  const { initialCaseState, caseReducer, finishCase, visibleComparisons, TRAY_HISTORY_MAX } = caseState;
  let n = 0;
  for (const sc of scenarios.filter((x) => x.id !== 0)) {
    const c = toCase(sc);
    const kp = c.keyPair;
    const t0 = 1000;
    // 1) 決め手の組（docSide[0] ↔ notifSide[0]）を照合 → keyPairCompared=true
    let s = initialCaseState(t0, c.documents[0].docId);
    s = caseReducer(s, { type: "toggleField", ref: kp.docSide[0], now: t0 + 100 });
    s = caseReducer(s, { type: "toggleField", ref: kp.notifSide[0], now: t0 + 200 });
    check(s.linkEvents.length === 1, `S${sc.id} 2点目で linkEvents が1件になる`);
    s = caseReducer(s, { type: "mark", mark: "mismatch", now: t0 + 300 });
    check(s.selected.length === 0 && s.comparisons.length === 1, `S${sc.id} 一致/不一致でトレイが空になる`);
    check(!("correct" in s) && !("outcome" in s), `S${sc.id} 判定前の状態に正誤が無い`);
    s = caseReducer(s, { type: "pickDecision", decision: sc.isFraud ? "report" : "ignore" });
    s = caseReducer(s, { type: "pickConfidence", confidence: 5 });
    const log = finishCase(c, s, { day: 1, order: 1, now: t0 + 5000, portraitShown: false });
    check(log.keyPairCompared === true, `S${sc.id} 決め手を照合したのに keyPairCompared=false`);
    check(log.correct === true && log.scoreDelta === 12, `S${sc.id} 正解・高確信の増減 ${log.scoreDelta} ≠ 12`);
    check(log.rtMs === 5000, `S${sc.id} rtMs ${log.rtMs} ≠ 5000（開いた t0=1000 → 確定 t0+5000）`);

    // 2) 決め手でない組（資料の1行目 ↔ ダミー通知の本文）だけ照合 → keyPairCompared=false
    const dummy = c.notifications.find((x) => !x.isTarget);
    let u = initialCaseState(t0, c.documents[0].docId);
    u = caseReducer(u, { type: "toggleField", ref: { side: "doc", docId: c.documents[0].docId, line: 0 }, now: t0 + 100 });
    u = caseReducer(u, { type: "toggleField", ref: { side: "notif", notifIndex: dummy.index, field: "body" }, now: t0 + 200 });
    u = caseReducer(u, { type: "mark", mark: "match", now: t0 + 300 });
    u = caseReducer(u, { type: "openHint", now: t0 + 400 });
    u = caseReducer(u, { type: "pickDecision", decision: sc.isFraud ? "ignore" : "report" });
    u = caseReducer(u, { type: "pickConfidence", confidence: 2 });
    const bad = finishCase(c, u, { day: 1, order: 1, now: t0 + 6000, portraitShown: false });
    check(bad.keyPairCompared === false, `S${sc.id} 決め手でない照合で keyPairCompared=true`);
    check(bad.correct === false && bad.scoreDelta === -8 && bad.hintUsed && bad.hintAt === 400, `S${sc.id} 不正解・ヒントの増減 ${bad.scoreDelta} ≠ -8`);

    // 3) 3件目のタップは B を置き換える。同じ項目の再タップは外す
    let v = initialCaseState(t0, c.documents[0].docId);
    const l0 = { side: "doc", docId: c.documents[0].docId, line: 0 };
    const l1 = { side: "doc", docId: c.documents[0].docId, line: 1 };
    v = caseReducer(v, { type: "toggleField", ref: l0, now: t0 });
    v = caseReducer(v, { type: "toggleField", ref: l1, now: t0 });
    v = caseReducer(v, { type: "toggleField", ref: kp.notifSide[0], now: t0 });
    check(v.selected.length === 2 && v.selected[1].side === "notif", `S${sc.id} 3件目が B を置き換えない`);
    v = caseReducer(v, { type: "toggleField", ref: l0, now: t0 });
    check(v.selected.length === 1, `S${sc.id} 再タップで選択が外れない`);
    n += 3;
  }
  // 4) 履歴の上限：11件記録すると表示は10件、ログは11件
  const c1 = toCase(scenarios.find((x) => x.id === 1));
  let w = initialCaseState(0, "calendar");
  for (let i = 0; i < TRAY_HISTORY_MAX + 1; i++) {
    w = caseReducer(w, { type: "toggleField", ref: { side: "doc", docId: "calendar", line: 0 }, now: i });
    w = caseReducer(w, { type: "toggleField", ref: { side: "doc", docId: "calendar", line: 1 }, now: i });
    w = caseReducer(w, { type: "mark", mark: "match", now: i });
  }
  check(visibleComparisons(w).length === TRAY_HISTORY_MAX && w.comparisons.length === TRAY_HISTORY_MAX + 1, "履歴の上限（表示10件・ログ全件）");
  check(c1.keyPair !== null, "S1 の決め手");
  // 5) desk-proto-2：開始（書類がカウンターに置かれた時刻）・検査モードの切替・書類操作の記録
  let v2 = initialCaseState(0, "calendar");
  v2 = caseReducer(v2, { type: "begin", now: 2000 });
  v2 = caseReducer(v2, { type: "docEvent", doc: "receipt", action: "toDesk", now: 2500 });
  v2 = caseReducer(v2, { type: "docEvent", doc: "phone", action: "toDesk", now: 2600 });
  v2 = caseReducer(v2, { type: "toggleInspect", now: 3000 });
  check(v2.inspecting === true, "検査モードに入る");
  v2 = caseReducer(v2, { type: "toggleField", ref: c1.keyPair.docSide[0], now: 3100 });
  v2 = caseReducer(v2, { type: "toggleInspect", now: 3200 });
  check(v2.inspecting === false && v2.selected.length === 0, "検査モードを抜けると選択が外れる");
  v2 = caseReducer(v2, { type: "pickDecision", decision: "report" });
  v2 = caseReducer(v2, { type: "pickConfidence", confidence: 3 });
  const l2 = finishCase(c1, v2, { day: 1, order: 1, now: 9000, portraitShown: true });
  check(l2.openedAt === 2000 && l2.rtMs === 7000, `rtMs の起点が begin（${l2.rtMs} ≠ 7000）`);
  check(l2.inspectToggles === 2 && l2.docEvents.length === 2 && l2.reviewViewMs === null, "inspectToggles・docEvents・reviewViewMs");
  check(l2.docTabViews.length === 1 && l2.docTabViews[0].docId === "receipt" && l2.docTabViews[0].at === 500, "資料を机へ出した記録が docTabViews に入る");
  // 6) desk-proto-4：窓口だより（出した回数・めくったページ）
  let v3 = initialCaseState(0, "calendar");
  v3 = caseReducer(v3, { type: "openBulletin" });
  v3 = caseReducer(v3, { type: "flipBulletin", day: 1 });
  v3 = caseReducer(v3, { type: "flipBulletin", day: 2 });
  v3 = caseReducer(v3, { type: "pickDecision", decision: "report" });
  v3 = caseReducer(v3, { type: "pickConfidence", confidence: 3 });
  const l3 = finishCase(c1, v3, { day: 2, order: 3, now: 9000, portraitShown: true });
  check(l3.bulletinOpens === 1 && l3.bulletinPages.join(",") === "1,2" && !("rulebookOpens" in l3), "bulletinOpens・bulletinPages（rulebookOpens は無い）");
  console.log(`案件状態 ${n + 3}通りの机上シミュレーションに不整合なし`);
}

// 重さと慣性（lib/desk/physics.ts）：必ず止まる・机の外へ出ない・重いほど滑らない・傾きの上限
function checkPhysics(ph) {
  const bounds = { minX: 100, maxX: 500, minY: 0, maxY: 300 };
  const run = (kind, vx, vy) => {
    const m = ph.materialOf(kind);
    let b = { x: 300, y: 150, vx, vy };
    let n = 0;
    let dist = 0;
    while (!ph.isResting(b) && n < 2000) {
      const nb = ph.step(b, 1 / 60, m, bounds);
      dist += Math.hypot(nb.x - b.x, nb.y - b.y);
      b = nb;
      n++;
    }
    return { b, n, dist };
  };
  const light = run("paper", 900, 0);
  const heavy = run("phone", 900, 0);
  check(light.n < 2000 && heavy.n < 2000, "滑った書類が必ず止まる");
  check(heavy.dist < light.dist, `重い物ほど滑らない（紙 ${Math.round(light.dist)}px > スマホ ${Math.round(heavy.dist)}px）`);
  const wall = run("paper", 6000, 6000);
  check(wall.b.x >= bounds.minX && wall.b.x <= bounds.maxX && wall.b.y >= bounds.minY && wall.b.y <= bounds.maxY, "強く投げても机の外へ出ない");
  const samples = [{ x: 0, y: 0, t: 0 }, { x: 40, y: 0, t: 40 }, { x: 80, y: 0, t: 80 }];
  const vPaper = ph.releaseVelocity(samples, ph.materialOf("paper"));
  const vStamp = ph.releaseVelocity(samples, ph.materialOf("stamp"));
  check(Math.round(vPaper.vx) === 1000 && vStamp.vx < vPaper.vx, `離した速さ（紙 ${Math.round(vPaper.vx)}px/秒、スタンプはそれより遅い）`);
  check(Math.abs(ph.tiltFor(99999, ph.materialOf("paper"))) === ph.MAX_TILT_DEG, "傾きは上限まで");
  check(Math.abs(ph.tiltFor(300, ph.materialOf("phone"))) < Math.abs(ph.tiltFor(300, ph.materialOf("paper"))), "重いほど傾かない");
  console.log(`物理    紙 ${Math.round(light.dist)}px／スマホ ${Math.round(heavy.dist)}px で停止、壁で跳ね返り机の中に収まる`);
}

async function main() {
  const { allScenarios } = await import(pathToFileURL(path.join(ROOT, "lib/scenarios.ts")).href);
  const { practiceScenario } = await import(pathToFileURL(path.join(ROOT, "scenarios/practice.ts")).href);
  const { toCase, joinDocument } = await import(pathToFileURL(path.join(ROOT, "lib/desk/scenarioAdapter.ts")).href);
  const { keyPairSpecs } = await import(pathToFileURL(path.join(ROOT, "lib/desk/keyPairs.ts")).href);
  const scoring = await import(pathToFileURL(path.join(ROOT, "lib/desk/scoring.ts")).href);
  const days = await import(pathToFileURL(path.join(ROOT, "lib/desk/days.ts")).href);
  const caseState = await import(pathToFileURL(path.join(ROOT, "lib/desk/caseState.ts")).href);
  const keyPairs = await import(pathToFileURL(path.join(ROOT, "lib/desk/keyPairs.ts")).href);

  const scenarios = [practiceScenario, ...allScenarios];
  check(Object.keys(keyPairSpecs).length === scenarios.length, "keyPairs の件数がシナリオ数と違う");
  for (const s of scenarios) checkScenario(s, toCase, joinDocument, keyPairSpecs[s.id]);
  checkScoring(scoring);
  checkDays(days, allScenarios.map((s) => s.id));
  checkCaseState(caseState, keyPairs, toCase, scenarios);
  checkPhysics(await import(pathToFileURL(path.join(ROOT, "lib/desk/physics.ts")).href));

  if (failures.length) {
    console.error(`\nNG ${failures.length}件`);
    for (const f of failures) console.error(" - " + f);
    process.exit(1);
  }
  console.log(`\nOK：${scenarios.length}件の文面が元と同一、決め手・採点・日割りに不整合なし`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
