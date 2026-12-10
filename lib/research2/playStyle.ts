// 研究2の研修修了画面に出すタイプ診断（ゲームでの調べ方のタイプ）。
// 1週間後のふりかえりテストに影響しないよう、テストの正誤・ゲームの正誤・信頼度は使わず、
// ゲームのブロックでの「調べ方」（照合の数・判定までの時間・確信度の付け方）だけで判定する。
// 研究1のタイプ診断（lib/playerType.ts）は正誤を使うので流用しない。

import type { CaseLog } from "@/lib/desk/types";

export type PlayStyleId = "carefulChecker" | "quickChecker" | "observer" | "intuitive";

/**
 * しきい値（1か所にまとめる。パイロットの値を見て調整する）
 *   manyComparisons：1件あたりの照合の数がこれ以上なら「照合が多い」
 *   slowMs：判定までの時間（案件の中央値）がこれ以上なら「時間をかける」
 *   sureConfidence：確信度の平均がこれ以上なら「自信を持って決める」
 */
export const PLAY_STYLE_THRESHOLDS = { manyComparisons: 2, slowMs: 120_000, sureConfidence: 4 } as const;

// 説明は「どう調べたか」の記述にとどめ、正誤やうまさには触れない
export const PLAY_STYLES: Record<PlayStyleId, { name: string; desc: string }> = {
  carefulChecker: { name: "じっくり照合タイプ", desc: "資料と通知を何度も見比べ、時間をかけて確かめてから判定していました。" },
  quickChecker: { name: "てきぱき照合タイプ", desc: "見比べる所をすばやく見つけ、手際よく照合していました。" },
  observer: { name: "じっくり観察タイプ", desc: "照合の記録は少なめでしたが、時間をかけて書類を読み込んでいました。" },
  intuitive: { name: "ひらめきタイプ", desc: "照合は少なめで、通知を見てすばやく判定していました。" },
};

export interface PlayStyleResult {
  id: PlayStyleId;
  /** 判定に使った案件の数（練習を除く） */
  cases: number;
  /** 1件あたりの照合の数（トレイから外したものを除く） */
  avgComparisons: number;
  /** 判定までの時間の中央値（ms） */
  medianRtMs: number;
  /** 確信度の平均（1〜5） */
  meanConfidence: number;
  /** 確信度が高め（自信を持って決める） */
  sure: boolean;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** ゲームの案件ログからタイプを判定する。練習（scenarioId 0）を除いて案件が無ければ null */
export function diagnosePlayStyle(logs: CaseLog[]): PlayStyleResult | null {
  const cases = logs.filter((l) => l.scenarioId !== 0);
  if (cases.length === 0) return null;
  const avgComparisons = cases.reduce((n, l) => n + l.comparisons.filter((c) => !c.removed).length, 0) / cases.length;
  const medianRtMs = median(cases.map((l) => l.rtMs));
  const meanConfidence = cases.reduce((n, l) => n + l.confidence, 0) / cases.length;
  const many = avgComparisons >= PLAY_STYLE_THRESHOLDS.manyComparisons;
  const slow = medianRtMs >= PLAY_STYLE_THRESHOLDS.slowMs;
  const id: PlayStyleId = many ? (slow ? "carefulChecker" : "quickChecker") : slow ? "observer" : "intuitive";
  return {
    id,
    cases: cases.length,
    avgComparisons: Math.round(avgComparisons * 10) / 10,
    medianRtMs: Math.round(medianRtMs),
    meanConfidence: Math.round(meanConfidence * 10) / 10,
    sure: meanConfidence >= PLAY_STYLE_THRESHOLDS.sureConfidence,
  };
}
