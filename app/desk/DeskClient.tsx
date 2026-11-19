"use client";

import { useEffect, useMemo, useState } from "react";
import { BoothScreen } from "@/components/desk/booth/BoothScreen";
import { TitleScreen } from "@/components/desk/TitleScreen";
import { IntroScreen } from "@/components/desk/IntroScreen";
import { MorningScreen } from "@/components/desk/MorningScreen";
import { DayReport } from "@/components/desk/DayReport";
import { EndingScreen } from "@/components/desk/EndingScreen";
import { FinalResult } from "@/components/desk/FinalResult";
import { DebugLogPanel } from "@/components/desk/DebugLogPanel";
import { OrientationGuard } from "@/components/desk/OrientationGuard";
import { useViewportGuard } from "@/components/desk/DeskOrientationButton";
import { buildDayPlans, scenarioForCase } from "@/lib/desk/days";
import { toCase } from "@/lib/desk/scenarioAdapter";
import { INITIAL_TRUST } from "@/lib/desk/scoring";
import { INTERLUDE, SPEAKER_NAME } from "@/lib/desk/story";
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
  // 横向きボタン・回転の後に拡大されたままになったら、拡大率を 1 に戻す（Android の Chrome 対策）
  useViewportGuard();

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
    case "feedback": {
      // 判定後（feedback）も同じ窓口の画面のまま。key が変わらないので作り直されない
      const id = s.phase === "case" ? scenarioId : (s.lastLog?.scenarioId ?? null);
      if (id === null || !plan) return null;
      const isPractice = id === 0;
      const isLastOfDay = !isPractice && s.caseIndex + 1 >= plan.caseIds.length;
      return (
        <BoothCase
          key={`${s.dayIndex}-${id}`}
          scenarioId={id}
          day={plan.day}
          indexInDay={isPractice ? 0 : s.caseIndex + 1}
          casesInDay={plan.caseIds.length}
          order={order}
          trust={s.trust}
          cards={s.cards}
          resumeLog={s.phase === "feedback" ? s.lastLog : null}
          nextLabel={isPractice ? "本番の1件目へ" : isLastOfDay ? "今日の報告へ" : "次の方どうぞ"}
          onDecided={s.recordCase}
          onNext={(ms) => {
            s.annotateLastLog({ reviewViewMs: ms });
            s.nextAfterFeedback();
          }}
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

// 窓口の1件。先輩の一言（あれば）は、相談者を呼ぶ前の吹き出しに出す。
// 判定後からの再開（resumeLog）は最初に描いたときだけ見る（通常の判定で後から値が入っても作り直さない）
function BoothCase(props: {
  scenarioId: number;
  day: number;
  indexInDay: number;
  casesInDay: number;
  order: number;
  trust: number;
  cards: number[];
  resumeLog: CaseLog | null;
  nextLabel: string;
  onDecided: (log: CaseLog) => void;
  onNext: (reviewViewMs: number | null) => void;
}) {
  const [resumeLog] = useState(props.resumeLog);
  const caseData = useMemo(() => toCase(scenarioForCase(props.scenarioId)), [props.scenarioId]);
  const line = INTERLUDE[`${props.day}-${props.indexInDay}`]?.[0];
  return (
    <BoothScreen
      caseData={caseData}
      day={props.day}
      indexInDay={props.indexInDay}
      casesInDay={props.casesInDay}
      order={props.order}
      trust={props.trust}
      cards={props.cards}
      resumeLog={resumeLog}
      idleLine={line ? `${SPEAKER_NAME[line.speaker]}：${line.text}` : undefined}
      nextLabel={props.nextLabel}
      onDecided={props.onDecided}
      onNext={props.onNext}
    />
  );
}

// 1件だけ遊ぶ確認用の画面（`?case=<id>`）。ストアには記録しない
function SingleCase({ scenarioId }: { scenarioId: number }) {
  const [log, setLog] = useState<CaseLog | null>(null);
  const [seenLog, setSeenLog] = useState(false);
  const [trust, setTrust] = useState(INITIAL_TRUST);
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
  if (log && seenLog) {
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
    <BoothScreen
      caseData={caseData}
      day={plan.day.day}
      indexInDay={caseData.isPractice ? 0 : plan.indexInDay}
      casesInDay={plan.day.caseIds.length}
      order={caseData.isPractice ? 0 : plan.indexInDay}
      trust={trust}
      cards={[]}
      nextLabel="ログを見る"
      onDecided={(l) => {
        setLog(l);
        setTrust(INITIAL_TRUST + l.scoreDelta);
      }}
      onNext={(ms) => {
        setLog((l) => (l ? { ...l, reviewViewMs: ms } : l));
        setSeenLog(true);
      }}
    />
  );
}
