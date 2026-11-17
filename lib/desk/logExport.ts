// セッションのログを JSON ファイルとしてダウンロードする（?debug=1 のときだけ使う）。
// Firestore には書き込まない（研究1の本番データと混ざるのを防ぐ。第2段階で別コレクションに保存する）

import type { DeskSession } from "./types";

export function sessionFileName(session: DeskSession): string {
  const d = new Date(session.startedAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `desk-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}-${session.sessionId.slice(-6)}.json`;
}

/** ブラウザでダウンロードを起こす。失敗しても例外は投げない（戻り値 false） */
export function downloadSessionJson(session: DeskSession): boolean {
  try {
    const blob = new Blob([JSON.stringify(session, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = sessionFileName(session);
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
