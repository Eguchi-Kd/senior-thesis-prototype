// 研究2の実験計画の定義（docs/研究2_テスト組み込み計画_試行版.md §0・§1）。組・手口・グループはここ以外に書かない。

import type { Tactic } from "./types";

export type SetId = "A" | "B";
export type LearnKind = "game" | "material";
export type Group = 1 | 2 | 3 | 4;
export type TestPhase = "pre" | "post" | "delayed";

/** 学ぶ事例の組。どちらも詐欺1件＋安全1件。scenarios はゲームでの案件の順番（資料もこの順に読む） */
export const SETS: Record<SetId, { scenarios: number[]; tactics: Tactic[] }> = {
  A: { scenarios: [1, 101], tactics: ["delivery", "warning"] },
  B: { scenarios: [2, 102], tactics: ["family", "account"] },
};

export interface GroupDef {
  gameSet: SetId;
  materialSet: SetId;
  /** 先に行う学習ブロック */
  first: LearnKind;
}

/** グループ1〜4：どちらの組をゲームで学ぶか × 順番 */
export const GROUPS: Record<Group, GroupDef> = {
  1: { gameSet: "A", materialSet: "B", first: "game" },
  2: { gameSet: "A", materialSet: "B", first: "material" },
  3: { gameSet: "B", materialSet: "A", first: "game" },
  4: { gameSet: "B", materialSet: "A", first: "material" },
};

export function isGroup(n: number): n is Group {
  return n === 1 || n === 2 || n === 3 || n === 4;
}

/** 自動割付の番号（0 始まり）→ グループ。来た順に 1 → 2 → 3 → 4 → 1 …（lib/research2/groupAssign.ts） */
export function groupForSlot(slot: number): Group {
  return ((((slot % 4) + 4) % 4) + 1) as Group;
}

/** ランダムなグループ（自動割付のカウンタに届かないとき） */
export function randomGroup(random: () => number = Math.random): Group {
  return (Math.floor(random() * 4) + 1) as Group;
}

/** 学習ブロックの順番（1つ目・2つ目） */
export function blocksFor(group: Group): { kind: LearnKind; set: SetId }[] {
  const g = GROUPS[group];
  const game = { kind: "game" as const, set: g.gameSet };
  const material = { kind: "material" as const, set: g.materialSet };
  return g.first === "game" ? [game, material] : [material, game];
}

/** その手口をどちらの方法で学ぶか */
export function conditionForTactic(group: Group, tactic: Tactic): LearnKind {
  return SETS[GROUPS[group].gameSet].tactics.includes(tactic) ? "game" : "material";
}
