"use client";

import { useEffect, useMemo, useState } from "react";
import { CaseScreen } from "@/components/desk/CaseScreen";
import { CaseFeedback } from "@/components/desk/CaseFeedback";
import { TitleScreen } from "@/components/desk/TitleScreen";
import { IntroScreen } from "@/components/desk/IntroScreen";
import { MorningScreen } from "@/components/desk/MorningScreen";
import { DayReport } from "@/components/desk/DayReport";
import { EndingScreen } from "@/components/desk/EndingScreen";
import { FinalResult } from "@/components/desk/FinalResult";
import { Dialogue } from "@/components/desk/Dialogue";
import { DebugLogPanel } from "@/components/desk/DebugLogPanel";
import { OrientationGuard } from "@/components/desk/OrientationGuard";
import { buildDayPlans, scenarioForCase } from "@/lib/desk/days";
import { toCase } from "@/lib/desk/scenarioAdapter";
import { INITIAL_TRUST } from "@/lib/desk/scoring";
import { getPersona } from "@/lib/desk/personas";
import { INTERLUDE } from "@/lib/desk/story";
import { playSound, preloadSounds, stopSound } from "@/lib/desk/sfx";
import type { CaseLog, Confidence } from "@/lib/desk/types";
import { currentDayPlan, currentOrder, currentScenarioId, toDeskSession, useDeskStore, type DeskState } from "@/store/deskStore";

interface Query {
  /** `?case=<id>`：案件1件だけを遊ぶ確認用 */
  caseId: number | null;
  /** `?debug=1`：ログの JSON ダウンロードなど */
  debug: boolean;
  /** `?trust=<n>`（debug 時のみ）：結末の確認用に信頼度を上書き */
  trust: number | null;
}

/**
 * 照合型ゲーム本編の画面切り替え。状態は store/deskStore.ts（sessionStorage に保存、再読み込みで再開）。
 * 遷移：タイトル → 導入 → [日 n] 朝の掲示 → 案件（1日目は先に練習）→ 判定後 → … → 日次レポート → 3日目後：結末 → 最終結果
 * 設計：docs/照合型ゲーム本編_設計計画.md
 */
export default function DeskClient() {
  // 静的書き出しでは描画前に URL を読めないため、表示後にクエリを読む（既存画面と同じ方式）
  const [query, setQuery] = useState<Query | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const c = p.get("case");
    const t = p.get("trust");
    setQuery({
      caseId: c === null ? null : Number(c),
      debug: p.get("debug") === "1",
      trust: t === null ? null : Number(t),
    });
  }, []);

  if (!query) return null;
  const single = query.caseId !== null && Number.isFinite(query.caseId);
  return (
    <>
      {/* 縦向きのスマホでは横向きを促す（タイトルも含め全画面で。横にすると消える） */}
      <OrientationGuard />
      {single ? (
        <SingleCase scenarioId={query.caseId as number} />
      ) : (
        <Flow debug={query.debug} trustOverride={query.debug && query.trust !== null && Number.isFinite(query.trust) ? query.trust : null} />
      )}
    </>
  );
}

// 3日間の通し
function Flow({ debug, trustOverride }: { debug: boolean; trustOverride: number | null }) {
  const s = useDeskStore();
  const plan = currentDayPlan(s);
  const scenarioId = currentScenarioId(s);
  const order = currentOrder(s);
  const plans = buildDayPlans(s.caseOrder);

  // BGM：窓口を開けてから日次レポートまで流し、結末で止める。再読み込みで再開した場合も音を読み込み直す
  useEffect(() => {
    if (s.phase === "title" || s.phase === "intro") return;
    preloadSounds();
    if (s.phase === "ending" || s.phase === "final") stopSound("bgm");
    else if (s.phase !== "morning") playSound("bgm");
  }, [s.phase]);

  // debug の信頼度上書きは一度だけ反映する（結末の3通りを確認するため）
  useEffect(() => {
    if (trustOverride !== null) s.setTrust(trustOverride);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 初回だけ
  }, [trustOverride]);

  return (
    <>
      {debug && <DebugLogPanel session={toDeskSession(s)} phase={s.phase} />}
      <FlowScreen s={s} plan={plan} plans={plans} scenarioId={scenarioId} order={order} debug={debug} />
    </>
  );
}

function FlowScreen({
  s,
  plan,
  plans,
  scenarioId,
  order,
  debug,
}: {
  s: DeskState;
  plan: ReturnType<typeof currentDayPlan>;
  plans: ReturnType<typeof buildDayPlans>;
  scenarioId: number | null;
  order: number;
  debug: boolean;
}) {
  switch (s.phase) {
    case "title":
      return <TitleScreen onStart={s.start} />;
    case "intro":
      return <IntroScreen onDone={s.finishIntro} />;
    case "morning":
      return plan ? <MorningScreen plan={plan} trust={s.trust} onOpen={s.openDesk} /> : null;
    case "case":
      return scenarioId === null || !plan ? null : (
        <CaseWithInterlude
          key={`${s.dayIndex}-${scenarioId}`}
          scenarioId={scenarioId}
          day={plan.day}
          indexInDay={scenarioId === 0 ? 0 : s.caseIndex + 1}
          casesInDay={plan.caseIds.length}
          order={order}
          trust={s.trust}
          rules={plan.rules}
          scrollHint={order <= 1}
          onDecided={s.recordCase}
        />
      );
    case "feedback": {
      const log = s.lastLog;
      if (!log) return null;
      const c = toCase(scenarioForCase(log.scenarioId));
      const isLastOfDay = !c.isPractice && plan !== undefined && s.caseIndex + 1 >= plan.caseIds.length;
      return (
        <CaseFeedback
          caseData={c}
          log={log}
          trust={s.trust}
          newCard={log.correct && s.cards.includes(log.scenarioId) && s.cards.indexOf(log.scenarioId) === s.cards.length - 1}
          nextLabel={c.isPractice ? "本番の1件目へ" : isLastOfDay ? "今日の報告へ" : "次の相談者へ"}
          onNext={s.nextAfterFeedback}
          scrollHint={order <= 1}
        />
      );
    }
    case "dayReport": {
      if (!plan) return null;
      const dayLogs = s.logs.filter((l) => l.day === plan.day && l.scenarioId !== 0);
      const newCards = dayLogs.filter((l) => l.correct).map((l) => l.scenarioId);
      return <DayReport day={plan.day} logs={dayLogs} trust={s.trust} newCards={newCards} isLastDay={s.dayIndex + 1 >= plans.length} onNext={s.nextDay} />;
    }
    case "ending":
      return <EndingScreen trust={s.trust} onDone={s.finishEnding} />;
    case "final":
      return (
        <FinalResult
          logs={s.logs.filter((l) => l.scenarioId !== 0)}
          trust={s.trust}
          cards={s.cards}
          session={toDeskSession(s)}
          debug={debug}
          onRestart={s.reset}
        />
      );
  }
}

// 案件の前に先輩の一言（あれば）を挟んでから案件画面を出す
function CaseWithInterlude({
  scenarioId,
  day,
  indexInDay,
  casesInDay,
  order,
  trust,
  rules,
  scrollHint,
  onDecided,
}: {
  scenarioId: number;
  day: number;
  indexInDay: number;
  casesInDay: number;
  order: number;
  trust: number;
  rules: ReturnType<typeof buildDayPlans>[number]["rules"];
  scrollHint: boolean;
  onDecided: (log: CaseLog) => void;
}) {
  const lines = INTERLUDE[`${day}-${indexInDay}`];
  const [interlude, setInterlude] = useState<{ done: boolean; skipped: boolean }>({ done: !lines, skipped: false });
  const caseData = useMemo(() => toCase(scenarioForCase(scenarioId)), [scenarioId]);
  if (!interlude.done && lines) {
    return (
      <main className="h-dvh p-3">
        <Dialogue lines={lines} onDone={(skipped) => setInterlude({ done: true, skipped })} doneLabel="案件へ" />
      </main>
    );
  }
  return (
    <CaseScreen
      caseData={caseData}
      day={day}
      indexInDay={indexInDay}
      casesInDay={casesInDay}
      order={order}
      trust={trust}
      rules={rules}
      consultantLine={`「${getPersona(scenarioId).intro}」`}
      scrollHint={scrollHint}
      dialogueSkipped={interlude.skipped}
      onDecided={onDecided}
    />
  );
}

// 1件だけ遊ぶ確認用の画面（`?case=<id>`）。ストアには記録しない
function SingleCase({ scenarioId }: { scenarioId: number }) {
  const [log, setLog] = useState<CaseLog | null>(null);
  const [seenLog, setSeenLog] = useState(false);
  const plan = useMemo(() => {
    const plans = buildDayPlans();
    const found = plans.find((p) => p.caseIds.includes(scenarioId)) ?? plans[0];
    return { day: found, indexInDay: Math.max(1, found.caseIds.indexOf(scenarioId) + 1) };
  }, [scenarioId]);
  const caseData = useMemo(() => {
    try {
      return toCase(scenarioForCase(scenarioId));
    } catch {
      return null;
    }
  }, [scenarioId]);

  if (!caseData) {
    return (
      <main className="flex h-dvh items-center justify-center">
        <p className="font-pixel text-lg">案件 {scenarioId} はありません（0, 1, 2, 3, 4, 101, 102）</p>
      </main>
    );
  }
  if (log) {
    if (!seenLog) {
      return (
        <CaseFeedback caseData={caseData} log={log} trust={INITIAL_TRUST + log.scoreDelta} newCard={true} nextLabel="ログを見る" onNext={() => setSeenLog(true)} />
      );
    }
    return (
      <main className="h-dvh overflow-auto p-4">
        <h2 className="font-pixel text-xl font-bold">記録（確認用）</h2>
        <p className="mt-1 text-base">
          {log.decision === "report" ? "詐欺の疑い" : "問題なし"}・確信度 {log.confidence as Confidence}・決め手の照合 {log.keyPairCompared ? "あり" : "なし"}・信頼度{" "}
          {log.scoreDelta >= 0 ? "+" : ""}
          {log.scoreDelta}
        </p>
        <pre className="mt-3 overflow-auto rounded-md bg-black/40 p-3 text-[13px] leading-snug">{JSON.stringify(log, null, 2)}</pre>
        <button type="button" onClick={() => location.reload()} className="font-pixel mt-3 min-h-11 rounded-md bg-[var(--desk-navy)] px-4 text-base font-bold text-white">
          もう一度
        </button>
      </main>
    );
  }
  return (
    <CaseScreen
      caseData={caseData}
      day={plan.day.day}
      indexInDay={plan.indexInDay}
      casesInDay={plan.day.caseIds.length}
      order={caseData.isPractice ? 0 : plan.indexInDay}
      trust={INITIAL_TRUST}
      rules={plan.day.rules}
      consultantLine={`「${getPersona(scenarioId).intro}」`}
      onDecided={setLog}
    />
  );
}
