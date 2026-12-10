// 研究2の流れ全体をくるむ物語（「スマホ相談窓口の新人研修」）。台詞はここに集約する。
// 事前テスト＝配属前の確認テスト、ゲーム＝実地研修、資料＝研修資料、事後テスト＝研修後の確認テスト、遅延＝ふりかえりテスト。
// 禁止：判定のヒント、判断を傾ける言い回し（「止めすぎに注意」「疑ってかかれ」など）。
//   テストの前に判断の基準を動かさないため。止めすぎにもコストがあることは、学習ブロックの中（ゲームの導入・資料の1ページ目）だけで伝える。
// 2つの学習方法は同じ重みで紹介する（どちらかを特別に見せない）。

import type { Speaker } from "@/lib/desk/story";
import type { LearnKind, TestPhase } from "./design";

export interface StoryLine {
  speaker: Speaker;
  text: string;
}

/** 確認テストの前の掲示（タイトル・主任の一言） */
export const TEST_FRAME: Record<TestPhase, { kicker: string; title: string; line: StoryLine }> = {
  pre: {
    kicker: "配属初日",
    title: "配属前の確認テスト",
    line: { speaker: "chief", text: "スマホ相談窓口へようこそ。研修を始める前に、いまの力を確かめておこう。答え合わせはあとでまとめてするから、気楽に答えてね。" },
  },
  post: {
    kicker: "研修のあと",
    title: "研修後の確認テスト",
    line: { speaker: "chief", text: "研修おつかれさま。最後にもう一度、確認テストを受けてもらう。1回目とは別の問題だ。" },
  },
  delayed: {
    kicker: "1週間後",
    title: "ふりかえりテスト",
    line: { speaker: "chief", text: "1週間ぶりだね。研修の内容を覚えているか、確認テストで確かめよう。終わったら答え合わせをしよう。" },
  },
};

/** 学習ブロックの前の掲示。ゲームと資料で同じ形・同じ長さにする */
export const BLOCK_FRAME: Record<LearnKind, { title: string; what: string; line: StoryLine }> = {
  game: {
    title: "実地研修",
    what: "窓口に立って、相談者の資料と届いた通知を見比べ、判定します（2件）。",
    line: { speaker: "senpai", text: "ここからは窓口での研修。最初に操作を教えるから、そのあと2件を担当してね。" },
  },
  material: {
    title: "研修資料",
    what: "窓口に届いた相談の事例と、その答えと解説を読みます（2件）。",
    line: { speaker: "senpai", text: "ここからは研修資料を読む時間。私がまとめた事例を2件、自分のペースで読んでね。" },
  },
};

/** 研修の修了（終了画面） */
export const DONE_FRAME = {
  title: "研修修了",
  line: { speaker: "chief", text: "これで研修はおしまい。1週間後に、ふりかえりテストでまた会おう。" } as StoryLine,
};
