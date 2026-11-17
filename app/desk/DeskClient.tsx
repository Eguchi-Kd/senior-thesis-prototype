"use client";

import { useEffect, useMemo, useState } from "react";
import { CaseScreen } from "@/components/desk/CaseScreen";
import { CaseFeedback } from "@/components/desk/CaseFeedback";
import { buildDayPlans, scenarioForCase } from "@/lib/desk/days";
import { toCase } from "@/lib/desk/scenarioAdapter";
import { INITIAL_TRUST } from "@/lib/desk/scoring";
import type { CaseLog } from "@/lib/desk/types";

/**
 * 照合型ゲーム本編の画面切り替え。
 * 段階2〜3：`/desk?case=<scenarioId>` で案件画面1件→判定後の画面→ログ（確認用）を表示する。
 * 3日間の流れ（タイトル・導入・日次レポート・結末）は段階4〜5で追加する。
 * 設計：docs/照合型ゲーム本編_設計計画.md
 */
export default function DeskClient() {
  // 静的書き出しでは描画前に URL を読めないため、表示後にクエリを読む（既存画面と同じ方式）
  const [caseId, setCaseId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("case");
    setCaseId(q === null ? null : Number(q));
    setReady(true);
  }, []);

  if (!ready) return null;
  if (caseId !== null && Number.isFinite(caseId)) return <SingleCase scenarioId={caseId} />;
  return <Placeholder />;
}

// 1件だけ遊ぶ確認用の画面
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
        <CaseFeedback
          caseData={caseData}
          log={log}
          trust={INITIAL_TRUST + log.scoreDelta}
          newCard={true}
          nextLabel="ログを見る"
          onNext={() => setSeenLog(true)}
        />
      );
    }
    return (
      <main className="h-dvh overflow-auto p-4">
        <h2 className="font-pixel text-xl font-bold">記録（確認用）</h2>
        <p className="mt-1 text-base">
          {log.decision === "report" ? "詐欺の疑い" : "問題なし"}・確信度 {log.confidence}・決め手の照合 {log.keyPairCompared ? "あり" : "なし"}・信頼度 {log.scoreDelta >= 0 ? "+" : ""}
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
      onDecided={setLog}
    />
  );
}

function Placeholder() {
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-3">
      <h1 className="font-pixel text-3xl">スマホ相談窓口</h1>
      <p className="text-base">準備中。確認用：<code>/desk/?case=1</code>（0, 1, 2, 3, 4, 101, 102）</p>
    </main>
  );
}
