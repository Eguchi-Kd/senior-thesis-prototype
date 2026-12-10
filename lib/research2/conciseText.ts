// 研究2だけで使う、短くした要点（keyPoints）と「覚えておくこと」（learningPoint）。
// ゲームの解説メモ・手口カードと、資料の事例ページの両方で同じ文面を使う（学ぶ内容を条件間でそろえるため）。
// 研究1と /desk は scenarios/*.ts の元の文面のまま（scripts/check_desk_text.cjs の1文字一致は元の文面で確かめる）。
// 書き方：一文は60字以内・一文一意（公用文作成の考え方）。詳しい解説（explanation）とヒントは元のまま。
// 元の文面から外した情報（案件101の「https だけでは本物の保証にならない」、案件2の「警察を名乗る場合は代表番号に」）は詳しい解説に残っている。
// あわせて、研究2だけで判定に関係しない文面を2つ差し替える（2026-12-11）：
//   ・ダミーのポスター：研究1では組の中で同じポスターが2回出る（組A：ねぶた祭、組B：星降る港）。2件目を別のポスターにして、ダミーだと見抜かれにくくする
//   ・練習の通知：研究1の「部屋の情報と見比べて」「見破ろう！」を、窓口の設定の言い方にそろえる
// どちらも決め手の行・項目（lib/desk/keyPairs.ts）ではないので、判定の根拠は変わらない。

import type { Case, CaseDocument, DocId, KeyPoints } from "@/lib/desk/types";

/** 研究2で差し替える資料（判定に関係しないダミーだけ）。行は "\n" で区切る */
const STUDY2_DOCS: Record<number, Partial<Record<DocId, string>>> = {
  101: { poster: "市民マラソン 2026\n10月4日（日）\n参加者募集中" },
  102: { poster: "市立図書館 古本市\n7月11日〜12日\n会場：中央図書館 1階" },
};

/** 研究2で差し替える練習の通知の本文 */
const STUDY2_PRACTICE_BODY = "本番では、ここに相談者のスマホに届いた通知が並びます。相談者の資料と見比べて、詐欺かどうかを判断しよう。";

function replaceDocs(docs: CaseDocument[], over: Partial<Record<DocId, string>> | undefined): CaseDocument[] {
  if (!over) return docs;
  return docs.map((d) => {
    const text = over[d.docId];
    return text === undefined ? d : { ...d, lines: text.split("\n").map((t, line) => ({ line, text: t })) };
  });
}

export const STUDY2_CONCISE: Record<number, { keyPoints: KeyPoints; learningPoint: string }> = {
  1: {
    keyPoints: {
      basis: "通知のサイト hayabusa-saihai.info が、メモの公式サイト hayabusa-unyu.co.jp と違う",
      compared: "メモの公式サイト ↔ 通知の送信元・リンク先",
      action: "リンクは開かず、ブックマークや公式アプリで配達状況を見る",
    },
    learningPoint: "送信元の名前は偽れる。サイト名が公式と一致するかを見る。",
  },
  101: {
    keyPoints: {
      basis: "自分で新しいPCからログインした日時と、通知の内容・時刻が一致。入力も求めていない",
      compared: "PCメモ（自分の行動）↔ 通知の内容・時刻",
      action: "不安なら、通知のリンクではなく公式アプリでログイン履歴を見る",
    },
    learningPoint: "ログインの通知＝詐欺ではない。自分の行動と合えば本物の可能性が高い。",
  },
  2: {
    keyPoints: {
      basis: "海外赴任中の兄が「今日、青森で事故」と言っている。登録外の番号・口止め・急な振込もある",
      compared: "カレンダーの家族の予定 ↔ メッセージの内容・送信元の番号",
      action: "いったん切り、登録済みの兄の番号にかけ直す",
    },
    learningPoint: "家族を名乗ってお金を求められたら、登録済みの番号にかけ直して確かめる。",
  },
  102: {
    keyPoints: {
      basis: "6/28に自分でパスワードを変えており、同じ日の通知と一致。リンクも入力の要求もない",
      compared: "カレンダーの自分の操作 ↔ メールの内容・日時",
      action: "心当たりがなければ、公式アプリやカード裏の番号に自分で問い合わせる",
    },
    learningPoint: "セキュリティの通知＝詐欺ではない。自分の操作と合えば本物の可能性が高い。",
  },
};

/** 研究2の文面に差し替えた Case（短い要点・覚えておくこと、ダミーのポスター、練習の通知）。対象外の案件はそのまま */
export function withStudy2Text(c: Case): Case {
  if (c.isPractice) {
    return { ...c, notifications: c.notifications.map((n) => (n.isTarget ? { ...n, body: STUDY2_PRACTICE_BODY } : n)) };
  }
  const t = STUDY2_CONCISE[c.scenarioId];
  const documents = replaceDocs(c.documents, STUDY2_DOCS[c.scenarioId]);
  return t ? { ...c, documents, keyPoints: t.keyPoints, learningPoint: t.learningPoint } : { ...c, documents };
}

/** 手口カードに出す「覚えておくこと」（研究2の短い文面。なければ元の文面） */
export function study2LearningPoint(scenarioId: number, original: string): string {
  return STUDY2_CONCISE[scenarioId]?.learningPoint ?? original;
}
