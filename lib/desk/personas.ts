// 相談者（物語の枠）。名前・導入の一言・判定後の反応だけを足し、証拠の文面は変えない（設計書 §3.2）。
// 禁止：導入の一言に判定のヒントを入れない（「なんか怪しい」「本物だと思う」などは不可）。
// 反応は判定の結果（hit=詐欺を止めた / miss=見逃し / fa=本物を止めた / cr=本物を通した）ごとの短い一言。
// 止めすぎにもコストがあることを、fa の反応で必ず伝える。

import type { Outcome } from "./types";

export interface Persona {
  scenarioId: number;
  /** 表示名（「〜さん」まで含む） */
  name: string;
  /** 立場（顔の下に小さく出す） */
  role: string;
  /** 案件の最初の一言（判定のヒントを含めない） */
  intro: string;
  /** 判定後の反応。該当しない結果（詐欺の案件での fa/cr など）は省略 */
  reactions: Partial<Record<Outcome, string>>;
  /** 画像ファイル名（public/desk/portraits/<portrait>.png。段階6で生成。無ければ記号で代替） */
  portrait: string;
}

export const personas: Record<number, Persona> = {
  0: {
    scenarioId: 0,
    name: "先輩（相談員）",
    role: "窓口の先輩",
    intro: "まずは練習。私のスマホに来た通知を見てみて。",
    reactions: {
      hit: "操作はこんな感じ。本番もこの流れだよ。",
      miss: "操作はこんな感じ。本番もこの流れだよ。",
      fa: "操作はこんな感じ。本番もこの流れだよ。",
      cr: "操作はこんな感じ。本番もこの流れだよ。",
    },
    portrait: "senpai",
  },
  1: {
    scenarioId: 1,
    name: "佐藤さん",
    role: "大学生",
    intro: "荷物の不在通知が来たんだけど、再配達を頼んでいい？",
    reactions: {
      hit: "止めてくれて助かった。配達状況は、ブックマークしてあるサイトから見てみるね。",
      miss: "言われたとおりリンクから再配達を頼んだら、住所とカード番号を入れさせられて……。後日、身に覚えのない請求が来たよ。",
    },
    portrait: "sato",
  },
  101: {
    scenarioId: 101,
    name: "田中さん",
    role: "会社員",
    intro: "新しい端末からログインって通知が来て、ちょっと気になって。",
    reactions: {
      cr: "そっか、昨日の夜に自分で新しいPCからログインしたやつだ。安心した。ありがとう。",
      fa: "え、止めるの？ パスワードを全部変えて、業務のアカウントも一度ロックして……半日つぶれたよ。結局、自分でログインしたときの通知だったみたい。",
    },
    portrait: "tanaka",
  },
  3: {
    scenarioId: 3,
    name: "鈴木さん",
    role: "年配の相談者",
    intro: "画面に急に警告が出て、電話しろって書いてあるの。",
    reactions: {
      hit: "電話しなくてよかった。画面は閉じて、困ったときはメモにある公式サポートに聞くことにするわ。",
      miss: "言われた番号に電話したら、遠隔操作のアプリを入れさせられて、サポート料だと言われてコンビニでカードを買わされたの……。",
    },
    portrait: "suzuki",
  },
  2: {
    scenarioId: 2,
    name: "高橋さん",
    role: "大学生",
    intro: "兄から事故の連絡が来て、すぐ振り込んでって。",
    reactions: {
      hit: "いったん切って、登録してある兄の番号にかけ直したら、普通に海外にいたよ。振り込まなくてよかった……。",
      miss: "30万円振り込んだあとで兄に連絡がついて、そんなメッセージは送っていないって。お金は戻ってこなかった。",
    },
    portrait: "takahashi",
  },
  4: {
    scenarioId: 4,
    name: "伊藤さん",
    role: "学祭に来た人",
    intro: "ポスターのQRを読んだらログインしてって出てきた。",
    reactions: {
      hit: "何も入力せずに閉じて、公式サイトを自分で検索して開いたよ。普通に見られた。",
      miss: "大学のアカウントでログインしたら、翌日から自分の名前で変なメッセージが友達に送られてた……。",
    },
    portrait: "ito",
  },
  102: {
    scenarioId: 102,
    name: "渡辺さん",
    role: "会社員",
    intro: "パスワード変更のお知らせが来たけど、本物？",
    reactions: {
      cr: "自分で変えた日のお知らせだったね。確認してもらえて安心した。",
      fa: "止めるって言うから銀行に電話して口座を一時停止したら、給料の振込が止まって大変だった。自分で変えたときの通知だったのに……。",
    },
    portrait: "watanabe",
  },
};

export function getPersona(scenarioId: number): Persona {
  const p = personas[scenarioId];
  if (!p) throw new Error(`personas: scenarioId ${scenarioId} の相談者がありません`);
  return p;
}

/** 判定の結果に応じた反応。定義が無ければ空文字 */
export function reactionFor(scenarioId: number, outcome: Outcome): string {
  return getPersona(scenarioId).reactions[outcome] ?? "";
}
