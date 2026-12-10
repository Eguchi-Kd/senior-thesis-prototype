// 研究2の割付：参加者コード、双子（a/b）の割付、出題順。
// どれも参加者コードから決まる関数にする（乱数を保存していなくても、遅延テストで計算し直せる）。

import { STUDY2_TEMPLATES } from "./items";
import { isGroup, type Group, type TestPhase } from "./design";
import type { RatingTestItem } from "./testItems";
import type { Study2Template } from "./types";

/** 参加者コードの文字（読み間違えやすい 0/O・1/I/L を除く） */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_RE = /^[1-4][ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/;

/** 参加者コード（6文字）。先頭1文字がグループ番号 */
export function generateParticipantCode(group: Group, random: () => number = Math.random): string {
  let s = String(group);
  for (let i = 0; i < 5; i++) s += CODE_CHARS[Math.floor(random() * CODE_CHARS.length)];
  return s;
}

/** 入力されたコードを正規化して検査する。正しければグループ番号を返す */
export function parseParticipantCode(input: string): { code: string; group: Group } | null {
  const code = input.trim().toUpperCase();
  if (!CODE_RE.test(code)) return null;
  const group = Number(code[0]);
  return isGroup(group) ? { code, group } : null;
}

// 文字列 → 32bit の種（FNV-1a）
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// 種から決まる乱数（mulberry32）
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 事前テストで出す双子の側。事後は反対側、遅延は事前と同じ側 */
export function preTwinSide(code: string, twinId: string): "a" | "b" {
  return hash(`${code}:${twinId}`) % 2 === 0 ? "a" : "b";
}

export function twinSideFor(code: string, twinId: string, phase: TestPhase): "a" | "b" {
  const pre = preTwinSide(code, twinId);
  if (phase === "post") return pre === "a" ? "b" : "a";
  return pre;
}

/** 詐欺・安全が3問続く箇所があるか */
export function hasRunOfThree(isFraud: boolean[]): boolean {
  for (let i = 2; i < isFraud.length; i++) {
    if (isFraud[i] === isFraud[i - 1] && isFraud[i] === isFraud[i - 2]) return true;
  }
  return false;
}

/**
 * 出題を8問（各手口の F1・S1＝詐欺4・安全4）に絞る（2026-12-10、本実験の時間短縮のため。2026-12-11 に正式採用）。
 * 16問に戻すときは null にし、lib/research2/version.ts の版を戻す。
 * 事前・事後・遅延のどれも同じ8テンプレートから出す（双子の割付は16問のときと同じ計算）
 */
export const ACTIVE_TWIN_IDS: readonly string[] | null = [
  "T_delivery_F1", "T_delivery_S1",
  "T_family_F1", "T_family_S1",
  "T_warning_F1", "T_warning_S1",
  "T_account_F1", "T_account_S1",
];

/** 出題に使うテンプレート */
export const ACTIVE_TEMPLATES: Study2Template[] = ACTIVE_TWIN_IDS
  ? STUDY2_TEMPLATES.filter((t) => ACTIVE_TWIN_IDS.includes(t.twinId))
  : STUDY2_TEMPLATES;

/** 出題順（twinId の並び）。詐欺・安全が3問続かないまでシャッフルを引き直す */
export function itemOrder(code: string, phase: TestPhase, templates: Study2Template[] = ACTIVE_TEMPLATES): string[] {
  const rand = seededRandom(hash(`${code}:order:${phase}`));
  const byId = new Map(templates.map((t) => [t.twinId, t]));
  const ids = templates.map((t) => t.twinId);
  for (let attempt = 0; attempt < 1000; attempt++) {
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    if (!hasRunOfThree(ids.map((id) => byId.get(id)!.isFraud))) return [...ids];
  }
  // 詐欺・安全が同数なら実際には起きない。起きても出題は止めない
  return [...ids];
}

/** その段階で出す問題（画面用の形。ACTIVE_TWIN_IDS のぶん） */
export function buildTestItems(code: string, phase: TestPhase): RatingTestItem[] {
  const byId = new Map(STUDY2_TEMPLATES.map((t) => [t.twinId, t]));
  return itemOrder(code, phase).map((twinId) => {
    const t = byId.get(twinId)!;
    const tw = t.twins[twinSideFor(code, twinId, phase)];
    return {
      id: tw.id,
      twinId: t.twinId,
      tactic: t.tactic,
      isFraud: t.isFraud,
      docLines: tw.docLines,
      notification: tw.notification,
      clueAnswer: tw.clueAnswer,
    };
  });
}

/** 双子の割付の記録（保存用）：twinId → 事前に出した側 */
export function twinAssignment(code: string): Record<string, "a" | "b"> {
  return Object.fromEntries(STUDY2_TEMPLATES.map((t) => [t.twinId, preTwinSide(code, t.twinId)]));
}
