// FieldRef（資料の行・通知の項目への参照）の補助関数。表示用のラベルと、DOM と対応づけるキーを作る。

import type { Case, FieldRef, NotifField } from "./types";

/** DOM の data-refkey や React の key に使う一意な文字列 */
export function refKey(ref: FieldRef): string {
  return ref.side === "doc" ? `doc:${ref.docId}:${ref.line}` : `notif:${ref.notifIndex}:${ref.field}`;
}

/** 通知の項目名（url は中身で「リンク先」「求められていること」を分ける。研究1の表示ラベルと同じ） */
export function notifFieldLabel(field: NotifField, urlKind?: "link" | "request"): string {
  switch (field) {
    case "sender":
      return "送信元";
    case "senderAddress":
      return "アドレス";
    case "body":
      return "本文";
    case "url":
      return urlKind === "request" ? "求められていること" : "リンク先";
    case "timestamp":
      return "時刻";
  }
}

/** FieldRef が指す文字列（存在しなければ undefined） */
export function refText(c: Case, ref: FieldRef): string | undefined {
  if (ref.side === "doc") {
    return c.documents.find((d) => d.docId === ref.docId)?.lines[ref.line]?.text;
  }
  return c.notifications[ref.notifIndex]?.[ref.field];
}

/** 照合トレイに出す短いラベル（例：「メモ」「通知：リンク先」「ほかの通知：本文」） */
export function refLabel(c: Case, ref: FieldRef): string {
  if (ref.side === "doc") {
    return c.documents.find((d) => d.docId === ref.docId)?.label ?? ref.docId;
  }
  const n = c.notifications[ref.notifIndex];
  const where = n?.isTarget ? "通知" : "ほかの通知";
  return `${where}：${notifFieldLabel(ref.field, n?.urlKind)}`;
}
