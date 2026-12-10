import { doc, runTransaction } from "firebase/firestore";
import { db, firebaseConfigured } from "@/lib/firebase";
import { groupForSlot, randomGroup, type Group } from "./design";

// 研究2のグループの自動割付（1つのURLから、来た順に 1 → 2 → 3 → 4 → 1 → … と割り付ける）。
// 同意ボタンを押したときに Firestore のカウンタをトランザクションで1増やし、受け取った番号からグループを決める。
// 同時に押されても Firestore が順番に処理するため、同じ番号を2人が受け取ることはない。
// 何人来ても、割り付けた人数の差はグループ間で最大1人になる。
// 通信できない・設定がないときはランダムに割り付けて先へ進む（実験を止めない）。割り付け方は記録して分析で区別する。

export const ASSIGN_COLLECTION = "study2Assign";
/** 本番のカウンタ。本実験の直前に Firebase のコンソールで n を 0 に戻す */
export const COUNTER_MAIN = "counter";
/** テスト実行（?test=1・?debug=1）のカウンタ。本番の割付に影響させない */
export const COUNTER_TEST = "counterTest";

/** カウンタに届かないときに待つ時間（ms） */
const TIMEOUT_MS = 5000;

export type AssignMethod = "counter" | "fallback" | "manual";

export interface GroupAssignment {
  group: Group;
  /** カウンタから受け取った番号（0 始まり）。カウンタを使わなかったときは null */
  slot: number | null;
  method: AssignMethod;
  /** 割付の時刻（epoch ms） */
  at: number;
}

// カウンタを1増やし、増やす前の値（＝この人の番号）を返す
async function takeSlot(counterId: string): Promise<number> {
  const ref = doc(db, ASSIGN_COLLECTION, counterId);
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const n = snap.exists() ? Number(snap.data().n) : 0;
    if (!Number.isInteger(n) || n < 0) throw Error(`counter の値が不正：${snap.data()?.n}`);
    tx.set(ref, { n: n + 1 });
    return n;
  });
}

/** グループを割り付ける。失敗しても必ずグループを返す（ランダム） */
export async function assignGroup(test: boolean): Promise<GroupAssignment> {
  const fallback = (): GroupAssignment => ({ group: randomGroup(), slot: null, method: "fallback", at: Date.now() });
  if (!firebaseConfigured) return fallback();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error("timeout")), TIMEOUT_MS);
    });
    const slot = await Promise.race([takeSlot(test ? COUNTER_TEST : COUNTER_MAIN), timeout]);
    return { group: groupForSlot(slot), slot, method: "counter", at: Date.now() };
  } catch (error) {
    // 外部サービスの障害で実験を止めない
    console.error("Failed to assign group by counter:", error);
    return fallback();
  } finally {
    if (timer) clearTimeout(timer);
  }
}
