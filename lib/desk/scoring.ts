// 信頼度（スコア）の定数と採点（設計書 §3.4、設計計画 §2.3）。数値はここ以外に書かない。
// 見逃しと止めすぎの減点は同じにする（止めすぎを軽くすると「全部止める」が得になるため）。速さには点を付けない。

import type { Confidence, Decision, Outcome } from "./types";

/** 開始時の信頼度 */
export const INITIAL_TRUST = 50;

/** 正解（詐欺を止めた・本物を通した） */
export const SCORE_CORRECT = 10;
/** 見逃し（詐欺を通した） */
export const SCORE_MISS = -5;
/** 止めすぎ（本物を止めた） */
export const SCORE_FALSE_ALARM = -5;
/** 確信度 4〜5 で正解したときの追加 */
export const SCORE_HIGH_CONFIDENCE_CORRECT = 2;
/** 確信度 4〜5 で不正解だったときの追加 */
export const SCORE_HIGH_CONFIDENCE_WRONG = -2;
/** ヒントを使った */
export const SCORE_HINT = -3;
/** この確信度以上を「高確信」とみなす */
export const HIGH_CONFIDENCE_MIN: Confidence = 4;

/**
 * 結末の閾値（3日間・本番6件の終了時の信頼度）。
 * 目安：6件中5件以上正解で「正式配属」、3〜4件で「継続」、2件以下で「再研修」
 * （正解のみ：6件=110、5件=95、4件=80、3件=65、2件=50）。
 */
export const ENDING_HIGH_MIN = 95;
export const ENDING_MID_MIN = 65;

export type Ending = "high" | "mid" | "low";

/** decision × isFraud から信号検出のカテゴリを導く（研究1の deriveSignalType と同じ規則） */
export function deriveOutcome(decision: Decision, isFraud: boolean): Outcome {
  if (isFraud) return decision === "report" ? "hit" : "miss";
  return decision === "report" ? "fa" : "cr";
}

export function isCorrectOutcome(outcome: Outcome): boolean {
  return outcome === "hit" || outcome === "cr";
}

export interface CaseScoreInput {
  isFraud: boolean;
  decision: Decision;
  confidence: Confidence;
  hintUsed: boolean;
}

export interface CaseScore {
  outcome: Outcome;
  correct: boolean;
  /** 正誤による増減 */
  base: number;
  /** 高確信の追加（該当しなければ 0） */
  confidenceBonus: number;
  /** ヒントの減点（使っていなければ 0） */
  hintPenalty: number;
  /** 合計 */
  delta: number;
}

/** 案件1件の信頼度の増減を計算する */
export function scoreCase(input: CaseScoreInput): CaseScore {
  const outcome = deriveOutcome(input.decision, input.isFraud);
  const correct = isCorrectOutcome(outcome);
  const base = correct ? SCORE_CORRECT : outcome === "miss" ? SCORE_MISS : SCORE_FALSE_ALARM;
  const highConfidence = input.confidence >= HIGH_CONFIDENCE_MIN;
  const confidenceBonus = !highConfidence ? 0 : correct ? SCORE_HIGH_CONFIDENCE_CORRECT : SCORE_HIGH_CONFIDENCE_WRONG;
  const hintPenalty = input.hintUsed ? SCORE_HINT : 0;
  return { outcome, correct, base, confidenceBonus, hintPenalty, delta: base + confidenceBonus + hintPenalty };
}

/** 終了時の信頼度から結末を決める */
export function decideEnding(trust: number): Ending {
  if (trust >= ENDING_HIGH_MIN) return "high";
  if (trust >= ENDING_MID_MIN) return "mid";
  return "low";
}
