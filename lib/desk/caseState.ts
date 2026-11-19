// 案件画面1件分の状態と操作（純粋な reducer）。React や @minecraft 等に依存しない。
// 時刻は呼び出し側が now（epoch ms）で渡し、ログには「案件を開いてからの経過 ms」で記録する。
// 判定前に正誤や決め手を一切計算しないこと（ゲームは答えを教えない）。

import { isKeyPairComparison, sameRef } from "./keyPairs";
import { scoreCase } from "./scoring";
import type { Case, CaseLog, Comparison, Confidence, Decision, DocAction, DocId, FieldRef, Mark } from "./types";

/** 照合トレイに表示する履歴の最大件数（ログには削除分も含めて全件残す） */
export const TRAY_HISTORY_MAX = 10;

export interface CaseState {
  openedAt: number;
  activeDoc: DocId;
  /** 選択中の項目（0〜2件。1件目が A、2件目が B） */
  selected: FieldRef[];
  comparisons: Comparison[];
  docTabViews: { docId: DocId; at: number }[];
  fieldSelections: { ref: FieldRef; at: number }[];
  linkEvents: { at: number }[];
  hintUsed: boolean;
  hintAt: number | null;
  hintOpen: boolean;
  /** 窓口だよりを机へ出した回数 */
  bulletinOpens: number;
  /** 窓口だよりでめくったページ（日付）の順 */
  bulletinPages: number[];
  stampOpen: boolean;
  decision: Decision | null;
  confidence: Confidence | null;
  dialogueSkipped: boolean;
  /** 検査モード中か（このときだけ項目を選べる。書類は動かせない） */
  inspecting: boolean;
  inspectToggles: number;
  docEvents: { doc: string; action: DocAction; at: number }[];
  stampDrops: number;
  memoOpen: boolean;
  memoOpens: number;
  memoOpenMs: number;
  /** 照合メモを開いた時刻（案件開始からの ms）。閉じていれば null */
  memoOpenedAt: number | null;
}

export type CaseAction =
  | { type: "begin"; now: number }
  | { type: "stampDrop" }
  | { type: "toggleMemo"; now: number }
  | { type: "toggleInspect"; now: number }
  | { type: "docEvent"; doc: string; action: DocAction; now: number }
  | { type: "openDoc"; docId: DocId; now: number }
  | { type: "toggleField"; ref: FieldRef; now: number }
  | { type: "clearSelection" }
  | { type: "mark"; mark: Mark; now: number }
  | { type: "removeComparison"; index: number }
  | { type: "openHint"; now: number }
  | { type: "closeHint" }
  | { type: "openBulletin" }
  | { type: "flipBulletin"; day: number }
  | { type: "setStampOpen"; open: boolean }
  | { type: "pickDecision"; decision: Decision }
  | { type: "pickConfidence"; confidence: Confidence }
  | { type: "skipDialogue" };

export function initialCaseState(now: number, firstDoc: DocId = "calendar", dialogueSkipped = false): CaseState {
  return {
    openedAt: now,
    activeDoc: firstDoc,
    selected: [],
    comparisons: [],
    docTabViews: [{ docId: firstDoc, at: 0 }],
    fieldSelections: [],
    linkEvents: [],
    hintUsed: false,
    hintAt: null,
    hintOpen: false,
    bulletinOpens: 0,
    bulletinPages: [],
    stampOpen: false,
    decision: null,
    confidence: null,
    dialogueSkipped,
    inspecting: false,
    inspectToggles: 0,
    docEvents: [],
    stampDrops: 0,
    memoOpen: false,
    memoOpens: 0,
    memoOpenMs: 0,
    memoOpenedAt: null,
  };
}

const since = (s: CaseState, now: number) => Math.max(0, now - s.openedAt);

/** 項目のタップ：選択中なら外す。2件目が入ったら「2点を結んだ」として記録。3件目は B を置き換える */
function toggleField(s: CaseState, ref: FieldRef, now: number): CaseState {
  const at = since(s, now);
  const idx = s.selected.findIndex((r) => sameRef(r, ref));
  if (idx >= 0) {
    return { ...s, selected: s.selected.filter((_, i) => i !== idx) };
  }
  const selected = s.selected.length < 2 ? [...s.selected, ref] : [s.selected[0], ref];
  const linkEvents = selected.length === 2 ? [...s.linkEvents, { at }] : s.linkEvents;
  return { ...s, selected, linkEvents, fieldSelections: [...s.fieldSelections, { ref, at }] };
}

/** 一致/不一致を記録してトレイを空にする。履歴が上限を超えたら、表示上は古いものから隠す（removed） */
function mark(s: CaseState, m: Mark, now: number): CaseState {
  if (s.selected.length !== 2) return s;
  const next: Comparison = { a: s.selected[0], b: s.selected[1], mark: m, at: since(s, now) };
  const comparisons = [...s.comparisons, next];
  const visible = comparisons.filter((c) => !c.removed);
  if (visible.length > TRAY_HISTORY_MAX) {
    const oldest = comparisons.indexOf(visible[0]);
    comparisons[oldest] = { ...comparisons[oldest], removed: true };
  }
  return { ...s, comparisons, selected: [] };
}

export function caseReducer(s: CaseState, a: CaseAction): CaseState {
  switch (a.type) {
    case "begin":
      // 書類がカウンターに置かれた時刻を案件の開始にする（desk-proto-2 の rtMs の起点）
      return { ...s, openedAt: a.now, docTabViews: [], docEvents: [] };
    case "stampDrop":
      return { ...s, stampDrops: s.stampDrops + 1 };
    case "toggleMemo": {
      const at = since(s, a.now);
      if (s.memoOpen) return { ...s, memoOpen: false, memoOpenMs: s.memoOpenMs + (at - (s.memoOpenedAt ?? at)), memoOpenedAt: null };
      return { ...s, memoOpen: true, memoOpens: s.memoOpens + 1, memoOpenedAt: at };
    }
    case "toggleInspect":
      // 検査モードを抜けるときは選択を外す（記録済みの照合は残る）
      return { ...s, inspecting: !s.inspecting, inspectToggles: s.inspectToggles + 1, selected: s.inspecting ? [] : s.selected };
    case "docEvent": {
      const at = since(s, a.now);
      const isEvidence = a.doc === "calendar" || a.doc === "receipt" || a.doc === "poster";
      // 資料（カレンダー・メモ・ポスター）を机へ出した・前面に出したときは、従来の docTabViews にも記録する
      const docTabViews =
        isEvidence && (a.action === "toDesk" || a.action === "front") ? [...s.docTabViews, { docId: a.doc as DocId, at }] : s.docTabViews;
      return { ...s, docTabViews, docEvents: [...s.docEvents, { doc: a.doc, action: a.action, at }] };
    }
    case "openDoc":
      if (a.docId === s.activeDoc) return s;
      return { ...s, activeDoc: a.docId, docTabViews: [...s.docTabViews, { docId: a.docId, at: since(s, a.now) }] };
    case "toggleField":
      return toggleField(s, a.ref, a.now);
    case "clearSelection":
      return { ...s, selected: [] };
    case "mark":
      return mark(s, a.mark, a.now);
    case "removeComparison":
      return { ...s, comparisons: s.comparisons.map((c, i) => (i === a.index ? { ...c, removed: true } : c)) };
    case "openHint":
      return { ...s, hintOpen: true, hintUsed: true, hintAt: s.hintAt ?? since(s, a.now) };
    case "closeHint":
      return { ...s, hintOpen: false };
    case "openBulletin":
      return { ...s, bulletinOpens: s.bulletinOpens + 1 };
    case "flipBulletin":
      return { ...s, bulletinPages: [...s.bulletinPages, a.day] };
    case "setStampOpen":
      return { ...s, stampOpen: a.open };
    case "pickDecision":
      return { ...s, decision: a.decision };
    case "pickConfidence":
      return { ...s, confidence: a.confidence };
    case "skipDialogue":
      return { ...s, dialogueSkipped: true };
  }
}

/** トレイに表示する履歴（削除していないもの、新しい順ではなく記録順） */
export function visibleComparisons(s: CaseState): { index: number; comparison: Comparison }[] {
  return s.comparisons.map((comparison, index) => ({ index, comparison })).filter((x) => !x.comparison.removed);
}

/** 決め手の組を1回でも照合したか（削除した履歴も含める：照合という行動は起きている） */
export function comparedKeyPair(c: Case, comparisons: Comparison[]): boolean {
  return comparisons.some((x) => isKeyPairComparison(c.keyPair, x.a, x.b));
}

export interface FinishContext {
  day: number;
  order: number;
  now: number;
  portraitShown: boolean;
}

/**
 * 判定を確定してログを作る。ここで初めて正誤を計算する。
 * 練習（isPractice）は正誤を出さず scoreDelta=0、correct は decision に関係なく true 扱いにしない（false 固定）。
 */
export function finishCase(c: Case, s: CaseState, ctx: FinishContext): CaseLog {
  if (s.decision === null || s.confidence === null) {
    throw new Error("finishCase: 判定と確信度が選ばれていません");
  }
  const score = scoreCase({ isFraud: c.isFraud, decision: s.decision, confidence: s.confidence, hintUsed: s.hintUsed });
  const practice = c.isPractice;
  return {
    scenarioId: c.scenarioId,
    day: ctx.day,
    order: ctx.order,
    openedAt: s.openedAt,
    decidedAt: ctx.now,
    // 研究1と定義が違う：案件の開始（書類がカウンターに置かれた時刻）から判定の確定（相談票を返した時刻）まで
    rtMs: since(s, ctx.now),
    decision: s.decision,
    confidence: s.confidence,
    correct: practice ? false : score.correct,
    outcome: score.outcome,
    hintUsed: s.hintUsed,
    hintAt: s.hintAt,
    docTabViews: s.docTabViews,
    fieldSelections: s.fieldSelections,
    linkEvents: s.linkEvents,
    comparisons: s.comparisons,
    keyPairCompared: comparedKeyPair(c, s.comparisons),
    bulletinOpens: s.bulletinOpens,
    bulletinPages: s.bulletinPages,
    inspectToggles: s.inspectToggles,
    docEvents: s.docEvents,
    reviewViewMs: null,
    stampDrops: s.stampDrops,
    memoOpens: s.memoOpens,
    // 開いたまま判定した場合は、判定の時刻までを数える
    memoOpenMs: s.memoOpenMs + (s.memoOpen && s.memoOpenedAt !== null ? Math.max(0, since(s, ctx.now) - s.memoOpenedAt) : 0),
    scoreDelta: practice ? 0 : score.delta,
    dialogueSkipped: s.dialogueSkipped,
    portraitShown: ctx.portraitShown,
  };
}
