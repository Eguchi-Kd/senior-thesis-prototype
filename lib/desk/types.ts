// 照合型ゲーム（/desk）のデータ型。
// 研究1のシナリオ（scenarios/*.ts）を「資料の行」と「通知の項目」に分解し、
// プレイヤーが2点を選んで照合できる形にする。文面は scenarioAdapter で1文字も変えずに写す。

import type { Difficulty } from "@/scenarios/types";

/** 資料（物理オブジェクト）の種類。研究1の calendar / receipt（表示名：メモ）/ poster に対応 */
export type DocId = "calendar" | "receipt" | "poster";

/** 通知の中で個別に選択できる項目 */
export type NotifField = "sender" | "senderAddress" | "body" | "url" | "timestamp";

/** 資料・通知の中の、選択できる1項目への参照 */
export type FieldRef =
  | { side: "doc"; docId: DocId; line: number }
  | { side: "notif"; notifIndex: number; field: NotifField };

/** 資料の1行（line は content を改行で分けた 0 始まりの添字） */
export interface DocLine {
  line: number;
  text: string;
}

/** 資料1枚（タブ1つ） */
export interface CaseDocument {
  docId: DocId;
  label: string;
  lines: DocLine[];
}

/**
 * url 欄の見せ方。研究1の GameClient.tsx の isLink と同じ規則で、
 * https?:// で始まるものは「リンク先」、それ以外（振込先・電話番号など）は「求められていること」。
 */
export type UrlKind = "link" | "request";

/** 相談者のスマホに届いた通知1件（ダミーも含む） */
export interface CaseNotification {
  index: number;
  type: "sms" | "email" | "app" | "system" | "alert";
  sender: string;
  senderAddress?: string;
  body: string;
  url?: string;
  urlKind?: UrlKind;
  timestamp: string;
  /** 相談された通知（判定対象）か */
  isTarget: boolean;
}

/** 決め手の照合。docSide のどれかと notifSide のどれかが照合されれば「決め手の照合をした」とみなす */
export interface KeyPair {
  docSide: FieldRef[];
  notifSide: FieldRef[];
}

/** 判定後の表示に使う解説の要点（研究1の keyPoints と同じ） */
export interface KeyPoints {
  basis: string;
  compared: string;
  action: string;
}

/** 案件1件。研究1の Scenario から scenarioAdapter で変換する */
export interface Case {
  scenarioId: number;
  title: string;
  isFraud: boolean;
  difficulty: Difficulty;
  /** 操作練習（正誤なし・採点なし） */
  isPractice: boolean;
  hint: string;
  explanation: string;
  learningPoint: string;
  cardEmoji?: string;
  keyPoints?: KeyPoints;
  documents: CaseDocument[];
  notifications: CaseNotification[];
  /** 相談された通知の添字（notifications の index） */
  targetIndex: number;
  /** 決め手の照合（練習では null） */
  keyPair: KeyPair | null;
}

/** プレイヤーが記録した照合の結果 */
export type Mark = "match" | "mismatch";

export interface Comparison {
  a: FieldRef;
  b: FieldRef;
  mark: Mark;
  /** 案件を開いてからの経過 ms */
  at: number;
  /** トレイの履歴から外した（ログには残す） */
  removed?: boolean;
}

/** 判定。研究1と同じ値（report＝詐欺の疑い、ignore＝問題なし） */
export type Decision = "report" | "ignore";
export type Confidence = 1 | 2 | 3 | 4 | 5;

/** 信号検出のカテゴリ（研究1の SignalType と同じ）：hit=詐欺を止めた / miss=見逃し / fa=止めすぎ / cr=本物を通した */
export type Outcome = "hit" | "miss" | "fa" | "cr";

/** 書類の操作の種類 */
/** arrange＝「整理」ボタンで机の書類をまとめて並べ直した（doc は "all"。desk-proto-5〜） */
export type DocAction = "toDesk" | "toCounter" | "front" | "move" | "arrange";

/** 案件1件のログ。研究1の ScenarioLog と意味を揃える（違いはコメントに明記） */
export interface CaseLog {
  scenarioId: number;
  day: number;
  /** 通し番号（練習を含まない、1始まり。練習は 0） */
  order: number;
  /** 案件の開始時刻（epoch ms）。desk-proto-2 は「書類がカウンターに置かれた時刻」、proto-1 は「案件画面を開いた時刻」 */
  openedAt: number;
  /** 判定を確定した時刻（epoch ms）。desk-proto-2 は「相談票を返した時刻」、proto-1 は「確信度を確定した時刻」 */
  decidedAt: number;
  /**
   * 反応時間 = decidedAt − openedAt。研究1は「初めて調べた時刻→判定確定」で定義が違う（報告でも明記する）。
   * desk-proto-2 では押印・確信度の記入・返却の操作時間を含む
   */
  rtMs: number;
  decision: Decision;
  confidence: Confidence;
  correct: boolean;
  outcome: Outcome;
  hintUsed: boolean;
  /** 案件を開いてからヒントを押すまでの ms（未使用なら null） */
  hintAt: number | null;
  docTabViews: { docId: DocId; at: number }[];
  fieldSelections: { ref: FieldRef; at: number }[];
  /** 2点を結んだ（照合トレイに2つ並んだ）時刻 */
  linkEvents: { at: number }[];
  comparisons: Comparison[];
  /** 決め手の組（keyPairs）を照合したか */
  keyPairCompared: boolean;
  /** 窓口だより（その日までのルールの冊子）を机へ出した回数（desk-proto-4〜。旧 rulebookOpens） */
  bulletinOpens: number;
  /** 窓口だよりでめくったページの日付の順（desk-proto-4〜） */
  bulletinPages: number[];
  /** 検査モード（照合）を切り替えた回数（desk-proto-2〜） */
  inspectToggles: number;
  /** 書類の操作（机へ出す・カウンターへ戻す・前面に出す・机の上で動かす）。desk-proto-2〜 */
  docEvents: { doc: string; action: DocAction; at: number }[];
  /** 判定後の解説メモを表示していた時間（ms）。次の相談者を呼んだ時点で確定（desk-proto-2〜） */
  reviewViewMs: number | null;
  /** スタンプをつかんで相談票の外で離した回数（desk-proto-3〜） */
  stampDrops: number;
  /** 照合メモを開いた回数と、開いていた合計時間（ms）（desk-proto-3〜） */
  memoOpens: number;
  memoOpenMs: number;
  /** この案件での信頼度の増減 */
  scoreDelta: number;
  /** 案件中の会話をスキップしたか */
  dialogueSkipped: boolean;
  /** 相談者の顔を表示したか（画像が無い環境では false） */
  portraitShown: boolean;
}

/** セッション全体のログ */
export interface DeskSession {
  sessionId: string;
  variant: "desk";
  deskVersion: string;
  startedAt: number;
  endedAt: number | null;
  /** 各日の所要時間（ms、日の添字順） */
  dayDurationsMs: number[];
  device: string;
  trust: number;
  cases: CaseLog[];
}
