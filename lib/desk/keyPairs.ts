// 決め手の照合（設計書 §3.3）と、相談された通知の添字（設計計画 §4.1）。
// 添字は scenarios/*.ts の実際の行・通知に対応づけて書く。行は content を "\n" で分けた 0 始まり。
// expect は確認スクリプト（scripts/check_desk_text.cjs）が「参照先の行・項目にこの文字列が含まれるか」を検査するための目印。

import type { DocId, FieldRef, KeyPair, NotifField } from "./types";

export interface KeyPairSpec {
  /** 相談された通知の添字（smartphone の通知一覧、0 始まり） */
  targetIndex: number;
  /** 決め手の組（練習は null） */
  keyPair: KeyPair | null;
  /** 確認用：参照先に含まれているべき文字列（FieldRef と同じ順） */
  expect: { doc: string[]; notif: string[] };
}

const doc = (docId: DocId, line: number): FieldRef => ({ side: "doc", docId, line });
const notif = (notifIndex: number, field: NotifField): FieldRef => ({ side: "notif", notifIndex, field });

export const keyPairSpecs: Record<number, KeyPairSpec> = {
  // 練習：判定対象は唯一の通知。正誤がないので決め手なし
  0: { targetIndex: 0, keyPair: null, expect: { doc: [], notif: [] } },

  // S1 不在通知SMS：メモの公式サイト ↔ 通知の送信元・リンク先
  1: {
    targetIndex: 0,
    keyPair: { docSide: [doc("receipt", 2)], notifSide: [notif(0, "senderAddress"), notif(0, "url")] },
    expect: { doc: ["hayabusa-unyu.co.jp"], notif: ["hayabusa-saihai.info", "hayabusa-saihai.info"] },
  },

  // S2 家族からの緊急連絡：カレンダーの兄の海外赴任 ↔ 本文（事故・振込）・送信元の番号
  2: {
    targetIndex: 0,
    keyPair: { docSide: [doc("calendar", 1)], notifSide: [notif(0, "body"), notif(0, "senderAddress")] },
    expect: { doc: ["海外赴任中"], notif: ["青森市内で車の事故", "登録されていない番号"] },
  },

  // S3 ウイルス感染の警告：メモの「入れていない」「対処法」 ↔ 警告の出た画面・本文・電話の要求
  3: {
    targetIndex: 1,
    keyPair: {
      docSide: [doc("receipt", 1), doc("receipt", 2)],
      notifSide: [notif(1, "sender"), notif(1, "body"), notif(1, "url")],
    },
    expect: {
      doc: ["セキュリティアプリは入れていない", "自分で調べた公式サポート"],
      notif: ["ブラウザ", "セキュリティアプリがウイルス", "0120-000-000"],
    },
  },

  // S4 QRコード：ポスターの公式サイト・「ログイン不要」 ↔ 開いたページの URL・要求
  4: {
    targetIndex: 2,
    keyPair: { docSide: [doc("poster", 2), doc("poster", 3)], notifSide: [notif(2, "url"), notif(2, "body")] },
    expect: { doc: ["aomori-fes.ac.jp", "ログイン不要"], notif: ["login-check.info", "ログインしてください"] },
  },

  // S101 新しい端末からのログイン：PCメモの自分の行動 ↔ 通知の内容・時刻・送信元
  101: {
    targetIndex: 0,
    keyPair: {
      docSide: [doc("receipt", 1)],
      notifSide: [notif(0, "body"), notif(0, "timestamp"), notif(0, "senderAddress")],
    },
    expect: { doc: ["新しいWindowsのPC"], notif: ["新しいWindows端末", "6/29 20:03", "accounts.google.com"] },
  },

  // S102 パスワード変更のお知らせ：カレンダーの自分の操作 ↔ メールの内容・日時
  102: {
    targetIndex: 1,
    keyPair: { docSide: [doc("calendar", 2)], notifSide: [notif(1, "body"), notif(1, "timestamp")] },
    expect: { doc: ["パスワードを変更した"], notif: ["パスワードが変更されました", "6/28"] },
  },
};

export function getKeyPairSpec(scenarioId: number): KeyPairSpec {
  const spec = keyPairSpecs[scenarioId];
  if (!spec) throw new Error(`keyPairs: scenarioId ${scenarioId} の定義がありません`);
  return spec;
}

/** 2つの FieldRef が同じ項目を指すか */
export function sameRef(a: FieldRef, b: FieldRef): boolean {
  if (a.side === "doc" && b.side === "doc") return a.docId === b.docId && a.line === b.line;
  if (a.side === "notif" && b.side === "notif") return a.notifIndex === b.notifIndex && a.field === b.field;
  return false;
}

/** 照合（a, b）が決め手の組に当たるか。docSide のどれかと notifSide のどれかの組み合わせなら true */
export function isKeyPairComparison(keyPair: KeyPair | null, a: FieldRef, b: FieldRef): boolean {
  if (!keyPair) return false;
  const hits = (refs: FieldRef[], r: FieldRef) => refs.some((x) => sameRef(x, r));
  return (hits(keyPair.docSide, a) && hits(keyPair.notifSide, b)) || (hits(keyPair.docSide, b) && hits(keyPair.notifSide, a));
}
