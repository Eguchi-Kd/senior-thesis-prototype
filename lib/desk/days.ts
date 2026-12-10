// 日ごとの構成と確認ルール（設計書 §3.1）。
// 研究2の研究モード（docs/研究2_テスト組み込み計画_試行版.md §2.3）では、2件＝1日で、ルールは3つとも最初から出す。
// 案件の順番は固定だが、研究2の条件割り当て（手口2つだけをゲームで学ぶ）に備えて、
// 任意のシナリオ ID の並びから日割りを作れるようにする（6件固定にしない）。

import { practiceScenario } from "@/scenarios/practice";
import { getScenarioById } from "@/lib/scenarios";
import type { Scenario } from "@/scenarios/types";

/** 1日に扱う本番の案件数 */
export const CASES_PER_DAY = 2;

export interface Rule {
  id: string;
  /** 現実でも使える確認行動として書く（ゲームの中でしか通用しない規則にしない） */
  text: string;
  /** このルールが追加される日（1始まり） */
  day: number;
}

/** 確認ルール。日ごとに1つ追加される。パイロット1で「説明が多い」との指摘があり短くした（ゲーム・資料・通常の /desk で共通） */
export const RULES: Rule[] = [
  {
    id: "rule-official",
    day: 1,
    text: "送信元・リンク先のサイト名を、控えにある公式のものと見比べる",
  },
  {
    id: "rule-context",
    day: 2,
    text: "通知の内容を、予定・家族の状況・いつもの対処法と見比べる",
  },
  {
    id: "rule-safe",
    day: 3,
    text: "本人の行動の記録と合っていれば、本物の可能性が高い",
  },
];

export interface DayPlan {
  /** 1始まり */
  day: number;
  /** 本番の案件（順番どおり）。練習は含まない */
  caseIds: number[];
  /** その日の最初に練習を入れるか（1日目だけ） */
  practiceFirst: boolean;
  /** その日までに有効なルール（新しいものは isNew） */
  rules: (Rule & { isNew: boolean })[];
  /** 研究モード：ルールを日ごとに増やさず、3つとも最初から「今日の確認ルール」として出す */
  allRules: boolean;
}

/** 既定の案件順：詐欺と安全を各日に混ぜ、「最後の日は安全ばかり」のような予測をさせない */
export const DEFAULT_CASE_ORDER: number[] = [1, 101, 3, 2, 4, 102];

/** その日までに有効なルール一覧を作る。all（研究モード）なら日に関係なく3つとも、新しい印なしで返す */
export function rulesForDay(day: number, all = false): DayPlan["rules"] {
  if (all) return RULES.map((r) => ({ ...r, isNew: false }));
  return RULES.filter((r) => r.day <= day).map((r) => ({ ...r, isNew: r.day === day }));
}

/** シナリオ ID の並びから日割りを作る。CASES_PER_DAY 件ずつ区切る */
export function buildDayPlans(caseOrder: number[] = DEFAULT_CASE_ORDER, allRules = false): DayPlan[] {
  const plans: DayPlan[] = [];
  for (let i = 0; i < caseOrder.length; i += CASES_PER_DAY) {
    const day = plans.length + 1;
    plans.push({
      day,
      caseIds: caseOrder.slice(i, i + CASES_PER_DAY),
      practiceFirst: day === 1,
      rules: rulesForDay(day, allRules),
      allRules,
    });
  }
  return plans;
}

/** シナリオ ID から Scenario を引く（0 は練習） */
export function scenarioForCase(scenarioId: number): Scenario {
  return scenarioId === 0 ? practiceScenario : getScenarioById(scenarioId);
}
