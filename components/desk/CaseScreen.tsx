"use client";

import { useCallback, useMemo, useReducer, useRef } from "react";
import type { Case, CaseLog, Confidence, Decision, DocId, FieldRef, Mark } from "@/lib/desk/types";
import type { DayPlan } from "@/lib/desk/days";
import { caseReducer, finishCase, initialCaseState, visibleComparisons, type CaseState } from "@/lib/desk/caseState";
import { refKey } from "@/lib/desk/fieldRef";
import { SCORE_HINT } from "@/lib/desk/scoring";
import { DocumentPanel } from "./DocumentPanel";
import { PhonePanel } from "./PhonePanel";
import { CompareTray } from "./CompareTray";
import { LinkOverlay } from "./LinkOverlay";
import { StampDrawer } from "./StampDrawer";
import { RulebookModal } from "./RulebookModal";
import { HintModal } from "./HintModal";

interface Props {
  caseData: Case;
  day: number;
  /** その日の何件目か（1始まり）と件数。練習は「練習」と表示 */
  indexInDay: number;
  casesInDay: number;
  /** 通し番号（練習は 0） */
  order: number;
  trust: number;
  rules: DayPlan["rules"];
  /** 相談者の導入の一言（物語層。段階4で personas から渡す） */
  consultantLine?: string;
  /** 「下にスクロール」の合図を出すか（最初の案件だけ） */
  scrollHint?: boolean;
  /** 案件前の会話をスキップしたか（ログ用） */
  dialogueSkipped?: boolean;
  onDecided: (log: CaseLog) => void;
}

/** 練習の3手順（研究1の8段階は長すぎたため）。状態から「いま何をすればよいか」を決める */
function practiceStep(s: CaseState): { n: 1 | 2 | 3; text: string } {
  if (s.docTabViews.length < 2) return { n: 1, text: "① 資料のタブ（メモ・ポスター）をタップして切り替えてみよう" };
  if (s.comparisons.length === 0) return { n: 2, text: "② 資料の行と通知の項目を1つずつタップして、「一致」か「不一致」を押そう" };
  return { n: 3, text: "③ 「スタンプ ▲」を開いて、判定と確信度を選んで押そう" };
}

// 案件画面：資料（左）とスマホ（右）を並べ、2点を選んで照合し、スタンプで判定する。
// 状態は lib/desk/caseState の reducer に置き、この部品は配線だけを行う
export function CaseScreen({ caseData, day, indexInDay, casesInDay, order, trust, rules, consultantLine, scrollHint = true, dialogueSkipped = false, onDecided }: Props) {
  const [s, dispatch] = useReducer(caseReducer, undefined, () =>
    initialCaseState(Date.now(), caseData.documents[0]?.docId ?? "calendar", dialogueSkipped),
  );
  const rootRef = useRef<HTMLDivElement | null>(null);

  const now = () => Date.now();
  const onOpenDoc = useCallback((docId: DocId) => dispatch({ type: "openDoc", docId, now: Date.now() }), []);
  const onTap = useCallback((ref: FieldRef) => dispatch({ type: "toggleField", ref, now: Date.now() }), []);
  const onMark = (mark: Mark) => dispatch({ type: "mark", mark, now: now() });
  const onPickDecision = (decision: Decision) => dispatch({ type: "pickDecision", decision });
  const onPickConfidence = (confidence: Confidence) => dispatch({ type: "pickConfidence", confidence });
  const onStamp = () => {
    dispatch({ type: "setStampOpen", open: false });
    onDecided(finishCase(caseData, s, { day, order, now: now(), portraitShown: false }));
  };

  const selectedKeys = useMemo(() => s.selected.map(refKey), [s.selected]);
  const history = visibleComparisons(s);
  const heading = caseData.isPractice ? "練習" : `${day}日目　案件 ${indexInDay}/${casesInDay}`;

  return (
    <div ref={rootRef} className="relative grid h-dvh grid-rows-[auto_minmax(0,1fr)_auto] gap-1.5 overflow-hidden p-1.5">
      {/* 上：窓口（背景・相談者の顔は段階6で差し替え） */}
      <header className="flex items-center gap-2 rounded-lg bg-[var(--desk-wall)] px-3 py-1 text-[var(--desk-ink)]">
        <div className="min-w-0 flex-1">
          <p className="font-pixel text-sm font-bold text-[var(--desk-slate)]">{heading}</p>
          {caseData.isPractice ? (
            <p className="font-pixel truncate text-base font-bold text-[var(--desk-navy)]">{practiceStep(s).text}</p>
          ) : (
            <p className="font-pixel truncate text-base">{consultantLine ?? `「${caseData.title}について相談したいんですが…」`}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => dispatch({ type: "openRulebook", now: now() })}
          className="font-pixel min-h-11 rounded-md bg-[var(--desk-navy)] px-3 text-base font-bold text-white"
        >
          ルール
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: "openHint", now: now() })}
          className={`font-pixel min-h-11 rounded-md px-3 text-base font-bold ${
            s.hintUsed ? "bg-[var(--desk-paper-shade)] text-[var(--desk-slate)]" : "bg-[var(--desk-yellow)] text-[var(--desk-ink)]"
          }`}
        >
          💡 ヒント
        </button>
        <div className="font-pixel text-right leading-tight">
          <p className="text-[13px] text-[var(--desk-slate)]">信頼度</p>
          <p className="text-xl font-bold">{trust}</p>
        </div>
      </header>

      {/* 中：資料とスマホ */}
      <main className="grid min-h-0 grid-cols-2 gap-2">
        <DocumentPanel caseData={caseData} activeDoc={s.activeDoc} selected={s.selected} onOpenDoc={onOpenDoc} onTap={onTap} scrollHint={scrollHint} />
        <PhonePanel caseData={caseData} selected={s.selected} onTap={onTap} scrollHint={scrollHint} />
      </main>

      {/* 下：照合トレイ */}
      <CompareTray
        caseData={caseData}
        selected={s.selected}
        history={history}
        onMark={onMark}
        onClear={() => dispatch({ type: "clearSelection" })}
        onRemove={(index) => dispatch({ type: "removeComparison", index })}
        onOpenStamp={() => dispatch({ type: "setStampOpen", open: true })}
      />

      <LinkOverlay containerRef={rootRef} keys={selectedKeys} />

      <StampDrawer
        open={s.stampOpen}
        decision={s.decision}
        confidence={s.confidence}
        onClose={() => dispatch({ type: "setStampOpen", open: false })}
        onPickDecision={onPickDecision}
        onPickConfidence={onPickConfidence}
        onStamp={onStamp}
      />

      {s.rulebookOpen && <RulebookModal rules={rules} onClose={() => dispatch({ type: "closeRulebook" })} />}
      {s.hintOpen && <HintModal hint={caseData.hint} penalty={SCORE_HINT} onClose={() => dispatch({ type: "closeHint" })} />}
    </div>
  );
}
