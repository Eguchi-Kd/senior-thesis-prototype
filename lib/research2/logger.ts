import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { create } from "zustand";
import { db, firebaseConfigured } from "@/lib/firebase";
import { toStudy2Payload, useStudy2Store } from "@/store/study2Store";

// 研究2の保存。研究1の sessions には書かず、study2Sessions / study2Delayed に書く（firestore.rules で書き込みのみ許可）。
// 外部サービスの障害で実験を止めないよう、失敗は握りつぶして状態だけ残す。呼び出し側は基本 await しない。

export const STUDY2_SESSIONS = "study2Sessions";
export const STUDY2_DELAYED = "study2Delayed";

/** 保存状態（終了画面での確認用）。pending>0 はサーバー未到達 */
export const useStudy2SaveStatus = create<{ pending: number; lastSyncedAt: number | null; lastError: string | null }>(() => ({
  pending: 0,
  lastSyncedAt: null,
  lastError: null,
}));

// Firestore は undefined を受け付けないため、JSON に通して落とす
const clean = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

// 分析の対象は「送信日時（サーバー時刻）」で絞り込む（docs/研究2_テスト組み込み計画_試行版.md §2.7）。
// updatedAt は毎回の送信時刻、firstSavedAt は最初の送信が届いた時刻（first=true の送信だけに付ける）。
async function write(collection: string, id: string, data: Record<string, unknown>, first: boolean): Promise<boolean> {
  if (!firebaseConfigured) return false; // 設定のない開発環境では送らない
  useStudy2SaveStatus.setState((st) => ({ pending: st.pending + 1 }));
  try {
    const stamps = first ? { firstSavedAt: serverTimestamp(), updatedAt: serverTimestamp() } : { updatedAt: serverTimestamp() };
    await setDoc(doc(db, collection, id), { ...clean(data), ...stamps }, { merge: true });
    useStudy2SaveStatus.setState((st) => ({ pending: st.pending - 1, lastSyncedAt: Date.now(), lastError: null }));
    return true;
  } catch (error) {
    console.error("Failed to save study2:", error);
    useStudy2SaveStatus.setState((st) => ({ pending: st.pending - 1, lastError: String(error) }));
    return false;
  }
}

/** 本実験のセッションを merge 保存する。同意前は保存しない（テスト実行を除く） */
export async function saveStudy2(): Promise<boolean> {
  const s = useStudy2Store.getState();
  if (!s.participantCode || (!s.consent.agreed && !s.testRun)) return false;
  // 最初の送信が届くまでは毎回 firstSavedAt を付ける（届いたら以後は付けない＝最初の送信時刻が残る）
  const ok = await write(STUDY2_SESSIONS, s.sessionId, toStudy2Payload(s), !s.firstSaved);
  if (ok && !useStudy2Store.getState().firstSaved) useStudy2Store.getState().markFirstSaved();
  return ok;
}

/** 遅延テストの保存。1回の受験ごとに別のドキュメントにする（同じコードで2回受けても上書きしない） */
export function saveDelayed(id: string, data: Record<string, unknown>, first: boolean): Promise<boolean> {
  return write(STUDY2_DELAYED, id, data, first);
}
