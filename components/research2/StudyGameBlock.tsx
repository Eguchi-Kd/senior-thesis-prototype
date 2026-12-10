"use client";

import { useEffect, useRef } from "react";
import { BoothCase } from "@/components/desk/BoothCase";
import { DayReport } from "@/components/desk/DayReport";
import { IntroScreen } from "@/components/desk/IntroScreen";
import { MorningScreen } from "@/components/desk/MorningScreen";
import { INTRO_STUDY } from "@/lib/desk/story";
import { playSound, preloadSounds, stopSound } from "@/lib/desk/sfx";
import { withStudy2Text } from "@/lib/research2/conciseText";
import { SETS, type SetId } from "@/lib/research2/design";
import { currentDayPlan, currentOrder, currentScenarioId, useDeskStore } from "@/store/deskStore";
import type { CaseLog } from "@/lib/desk/types";
import type { GameBlockRecord } from "@/store/study2Store";

interface Props {
  set: SetId;
  /** 初回だけ deskStore を研究モードで作り直す（再読み込みでは続きから） */
  started: boolean;
  onStarted: () => void;
  onDone: (rec: GameBlockRecord) => void;
  /** 1件判定するごとに、それまでの案件ログを渡す（途中でやめた人の記録を残すため） */
  onProgress?: (cases: CaseLog[]) => void;
}

/**
 * 研究2のゲーム条件。/desk の画面部品を研究モード（練習＋2件＝1日、ルール3つ、結末なし）で並べる。
 * 遷移：導入 → 朝の掲示 → 練習 → 案件2件 → 日次レポート →（結末の代わりに）研究の流れへ戻る
 */
export function StudyGameBlock({ set, started, onStarted, onDone, onProgress }: Props) {
  const s = useDeskStore();
  const doneRef = useRef(false);

  // 初回：組の案件で研究モードを始める
  useEffect(() => {
    if (started) return;
    useDeskStore.getState().startStudy(SETS[set].scenarios);
    onStarted();
  }, [started, set, onStarted]);

  // BGM は /desk と同じく窓口を開けてから日次レポートまで
  useEffect(() => {
    if (!started || s.phase === "title" || s.phase === "intro") return;
    preloadSounds();
    if (s.phase === "ending" || s.phase === "final") stopSound("bgm");
    else if (s.phase !== "morning") playSound("bgm");
  }, [started, s.phase]);

  // 判定が記録されるたびに、途中の案件ログを研究の記録へ写す（練習を含む）
  const logCount = s.logs.length;
  useEffect(() => {
    if (!started || logCount === 0) return;
    onProgress?.(useDeskStore.getState().logs);
  }, [started, logCount, onProgress]);

  // 日次レポートの後（結末に入った時点）で、案件ログを研究の記録へ写して戻る
  useEffect(() => {
    if (!started || doneRef.current) return;
    if (s.phase !== "ending" && s.phase !== "final") return;
    doneRef.current = true;
    stopSound("bgm");
    const st = useDeskStore.getState();
    onDone({
      set,
      deskSessionId: st.sessionId,
      startedAt: st.startedAt,
      endedAt: st.endedAt ?? Date.now(),
      introSkipped: st.introSkipped,
      dayDurationsMs: st.dayDurationsMs,
      trust: st.trust,
      cases: st.logs,
    });
  }, [started, s.phase, set, onDone]);

  if (!started || !s.studyMode) return null;
  const plan = currentDayPlan(s);
  switch (s.phase) {
    case "intro":
      return <IntroScreen lines={INTRO_STUDY} onDone={s.finishIntro} doneLabel="窓口へ" />;
    case "morning":
      return plan ? <MorningScreen plan={plan} trust={s.trust} onOpen={s.openDesk} /> : null;
    case "case":
    case "feedback": {
      const id = s.phase === "case" ? currentScenarioId(s) : (s.lastLog?.scenarioId ?? null);
      if (id === null || !plan) return null;
      const isPractice = id === 0;
      const isLast = !isPractice && s.caseIndex + 1 >= plan.caseIds.length;
      return (
        <BoothCase
          key={`${s.dayIndex}-${id}`}
          scenarioId={id}
          day={plan.day}
          indexInDay={isPractice ? 0 : s.caseIndex + 1}
          casesInDay={plan.caseIds.length}
          order={currentOrder(s)}
          trust={s.trust}
          cards={s.cards}
          resumeLog={s.phase === "feedback" ? s.lastLog : null}
          nextLabel={isPractice ? "本番の1件目へ" : isLast ? "今日の報告へ" : "次の方どうぞ"}
          transformCase={withStudy2Text}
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
      return <DayReport day={plan.day} logs={dayLogs} trust={s.trust} newCards={newCards} isLastDay onNext={s.nextDay} lastLabel="次へ進む →" study />;
    }
    default:
      return null;
  }
}
