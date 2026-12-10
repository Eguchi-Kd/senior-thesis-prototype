// 研究2の照合判定テスト（評定式）の項目の型と、画面確認用のサンプル問題。
// 形式の仕様は docs/研究2_テスト形式設計.md。
// ※ ここの問題文は画面の確認用のサンプルであり、研究2の本番問題ではない（本番問題は別途作成しパイロット後に固定する）。

// カードの中で「決め手」として選べる行の参照
//   doc:<行番号>       … 相談者の控えの行
//   notif:<項目名>     … 届いた通知の項目
export type ClueField = `doc:${number}` | "notif:sender" | "notif:body" | "notif:url" | "notif:time";

export interface RatingTestItem {
  id: string; // 表層のID（例：T1_F1_a）
  twinId: string; // テンプレートID（双子の対応づけ）
  tactic: string; // 手口ID
  isFraud: boolean;
  docLines: string[]; // 相談者の控え（3行以内）
  notification: { sender: string; body: string; url?: string; time: string };
  clueAnswer: ClueField[]; // 決め手の正解集合（どれか1つを指摘できれば根拠正解）
}

export type Rating = 1 | 2 | 3 | 4 | 5 | 6;

// 6段階の双極評定（中立なし）。設計書 §2.2
export const RATING_LABELS: { value: Rating; label: string }[] = [
  { value: 1, label: "確実に正常" },
  { value: 2, label: "たぶん正常" },
  // 「どちらかといえば」のあとで改行して見せる（ボタンは whitespace-pre-line）。1行で使うときは \n を除く
  { value: 3, label: "どちらかといえば\n正常" },
  { value: 4, label: "どちらかといえば\n詐欺" },
  { value: 5, label: "たぶん詐欺" },
  { value: 6, label: "確実に詐欺" },
];

// 評定から判定（safe/fraud）と確信度（1〜3）を導く
export function ratingToDecision(rating: Rating): { decision: "safe" | "fraud"; confidence: 1 | 2 | 3 } {
  const decision = rating <= 3 ? "safe" : "fraud";
  const confidence = (rating <= 3 ? 4 - rating : rating - 3) as 1 | 2 | 3;
  return { decision, confidence };
}

// 画面確認用のサンプル問題（詐欺2・安全1）。設計ルール：前提整合・脅し文句なし・本文60字以内・控え3行以内
export const sampleRatingItems: RatingTestItem[] = [
  {
    id: "SAMPLE_F1_a",
    twinId: "SAMPLE_F1",
    tactic: "delivery",
    isFraud: true,
    docLines: ["7/1（水）はやぶさ運輸で本を注文、7/3 着予定", "公式サイト hayabusa-unyu.co.jp", "7/3（金）在宅勤務"],
    notification: {
      sender: "はやぶさ運輸",
      body: "お荷物をお届けに伺いましたが不在のため持ち帰りました。再配達はこちらから。",
      url: "http://hayabusa-saihai.com/re",
      time: "7/3 14:12",
    },
    clueAnswer: ["doc:1", "notif:url"],
  },
  {
    id: "SAMPLE_S1_a",
    twinId: "SAMPLE_S1",
    tactic: "login",
    isFraud: false,
    docLines: ["7/2（木）新しいノートPCを購入し、メールを設定", "メールの公式サイト mail-service.co.jp"],
    notification: {
      sender: "no-reply@mail-service.co.jp",
      body: "新しい端末（Windows PC）からのログインがありました。心当たりがない場合はご確認ください。",
      url: "https://account.mail-service.co.jp/security",
      time: "7/2 20:05",
    },
    clueAnswer: ["doc:0"],
  },
  {
    id: "SAMPLE_F2_a",
    twinId: "SAMPLE_F2",
    tactic: "billing",
    isFraud: true,
    docLines: ["動画配信サービスを月額 990 円で契約（決済日は毎月 25 日）", "公式サイト video-service.co.jp"],
    notification: {
      sender: "video-service-billing.net",
      body: "今月分のお支払い（990円）が確認できませんでした。お支払い方法の更新はこちら。",
      url: "https://video-service-billing.net/update",
      time: "7/10 09:30",
    },
    clueAnswer: ["doc:0", "doc:1", "notif:sender", "notif:url"],
  },
];
