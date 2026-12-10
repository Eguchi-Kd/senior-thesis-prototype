// 物語層の台詞（主任・先輩）と結末3通り。すべてここに集約する。
// 禁止：判定のヒントになる言い回し（特定の案件の内容・「怪しい」「本物だ」等の示唆）を入れない。
// 読む量は合計90秒以内、すべてスキップ可（設計計画 §2.3）。

import type { Ending } from "./scoring";

export type Speaker = "chief" | "senpai";

export interface Line {
  speaker: Speaker;
  text: string;
}

export const SPEAKER_NAME: Record<Speaker, string> = {
  chief: "主任",
  senpai: "先輩",
};

export const TITLE = "スマホ相談窓口";
export const TAGLINE = "届いた通知が本物か、相談者の資料と見比べて判断しよう";

/** 導入（3コマ）。最後で「止めすぎにもコストがある」を必ず伝える */
export const INTRO: Line[] = [
  { speaker: "chief", text: "ようこそ、スマホ相談窓口へ。ここには「この通知、大丈夫？」という相談が毎日届く。" },
  {
    speaker: "chief",
    text: "相談者の手元の資料と、届いた通知を見比べて、怪しければ「詐欺の疑い」で止める。本物なら「問題なし」で通す。",
  },
  {
    speaker: "chief",
    text: "気をつけてほしいのは、止めすぎも失敗だということ。本物を止めれば相談者は困る。見逃しと同じだけ、信頼を失う。3日間、頼んだよ。",
  },
];

/** 研究モードの導入（研究2）。「3日間」とは言わず、止めすぎにもコストがあることは通常の導入と同じ文で伝える */
export const INTRO_STUDY: Line[] = [
  INTRO[0],
  INTRO[1],
  {
    speaker: "chief",
    text: "気をつけてほしいのは、止めすぎも失敗だということ。本物を止めれば相談者は困る。見逃しと同じだけ、信頼を失う。今日は頼んだよ。",
  },
];

/**
 * 研究モードの朝の一言（研究2）。確認ルールは3つとも最初から出す。
 * 一言は置かない：朝の紙と机の窓口だよりにルール3つがそのまま出ており、「確認ルールは3つ」と重ねて言う必要がないため（2026-12-11）。
 * ルールは朝の紙に残す（窓口だよりは開かないと見えないので、資料の1ページ目と同じくルールを必ず一度見せる場所にする）
 */
export const MORNING_STUDY: Line[] = [];

/** 朝の掲示での主任の一言（日ごと） */
export const MORNING: Record<number, Line[]> = {
  1: [{ speaker: "chief", text: "今日から3日間の研修だ。まずは先輩に操作を教わってから、2件を担当してもらう。" }],
  2: [{ speaker: "chief", text: "昨日はお疲れさま。今日は確認ルールが1つ増える。資料のどこを見るかは案件ごとに違うから、決めつけずに読むこと。" }],
  3: [{ speaker: "chief", text: "最終日だ。「怪しい」で終わらせないこと。本物なら通すのも、この窓口の仕事だ。" }],
};

/** 案件の合間の先輩の一言（たまに）。キーは `${day}-${indexInDay}`（indexInDay は1始まり） */
export const INTERLUDE: Record<string, Line[]> = {
  "2-2": [{ speaker: "senpai", text: "2件目もよろしく。迷ったら「窓口だより」を見直してね。" }],
  "3-2": [{ speaker: "senpai", text: "最後の1件。これが終わったら主任から話があるって。" }],
};

/** 日次レポートの主任の講評。見逃し・止めすぎの有無で切り替える（案件の内容には触れない） */
export function dayReportLine(misses: number, falseAlarms: number): Line {
  if (misses === 0 && falseAlarms === 0) {
    return { speaker: "chief", text: "今日は全部の判定が合っていた。この調子で。" };
  }
  if (misses > 0 && falseAlarms > 0) {
    return {
      speaker: "chief",
      text: "見逃しも止めすぎもあった。どちらも相談者にとっては損失だ。資料と通知のどこが合っていて、どこが合っていないか、一つずつ確かめよう。",
    };
  }
  if (misses > 0) {
    return { speaker: "chief", text: "見逃しがあった。相談者は言われたとおりに動いてしまう。止めるべきものは止めること。" };
  }
  return {
    speaker: "chief",
    text: "止めすぎがあった。本物を止められた相談者は、その分の手間と時間を失う。相談者自身の記録と一致しているなら、通す勇気も必要だ。",
  };
}

/** 結末3通り。いずれも「止めすぎ」と「見逃し」の両方に触れ、警戒一辺倒を褒めない */
export const ENDINGS: Record<Ending, { title: string; lines: Line[] }> = {
  high: {
    title: "正式配属",
    lines: [
      { speaker: "chief", text: "3日間よく見てくれた。詐欺を止め、本物は通す。その両方ができる相談員は多くない。" },
      { speaker: "chief", text: "明日から正式にこの窓口を任せる。これからも、止めすぎず、見逃さず。" },
    ],
  },
  mid: {
    title: "研修つづき",
    lines: [
      { speaker: "chief", text: "判定は半分以上合っていた。ただ、見逃しか止めすぎのどちらかが残っている。どちらも相談者の損失になる。" },
      { speaker: "chief", text: "研修をもう少し続けよう。資料と通知を一つずつ見比べる癖がつけば、きっと任せられる。" },
    ],
  },
  low: {
    title: "再研修",
    lines: [
      { speaker: "chief", text: "今回は見逃しや止めすぎが目立った。怪しさの印象だけで決めると、どちらも起きる。" },
      { speaker: "chief", text: "相談者の資料と通知のどこが合って、どこが合わないかを一つずつ確かめる練習から、もう一度やり直そう。" },
    ],
  },
};
