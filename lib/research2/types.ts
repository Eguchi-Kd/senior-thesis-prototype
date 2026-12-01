// 研究2の問題データの型。lib/research2/items.ts（生成ファイル）が使う。
import type { ClueField } from "./testItems";

/** 手口。docs/研究2_テスト問題_v0.md の T1〜T4 に対応 */
export type Tactic = "delivery" | "family" | "warning" | "account";

/** 双子の片方（表層）。画面には RatingTestItem に変換して渡す */
export interface Study2Twin {
  id: string;
  docLines: string[];
  notification: { sender: string; body: string; url?: string; time: string };
  clueAnswer: ClueField[];
}

/** テンプレート（双子の組）。rule は遅延テスト後の答え合わせに出す説明 */
export interface Study2Template {
  twinId: string;
  tactic: Tactic;
  isFraud: boolean;
  rule: string;
  twins: { a: Study2Twin; b: Study2Twin };
}
