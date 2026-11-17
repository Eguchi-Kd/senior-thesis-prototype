// 研究1の Scenario を照合型の Case に変換する。
// 証拠の文面（資料・通知・hint・explanation・learningPoint・keyPoints）は1文字も変えずに写す。
// 行への分解は "\n" で区切るだけ（trim しない）。元に戻せることを scripts/check_desk_text.cjs で確認する。

import type { DigitalContent, Scenario, ScenarioObject } from "@/scenarios/types";
import type { Case, CaseDocument, CaseNotification, DocId, UrlKind } from "./types";
import { getKeyPairSpec } from "./keyPairs";

const DOC_IDS: readonly DocId[] = ["calendar", "receipt", "poster"];

/** 研究1の GameClient.tsx の isLink と同じ規則。https?:// で始まれば「リンク先」、それ以外は「求められていること」 */
export function classifyUrl(url: string): UrlKind {
  return /^https?:\/\//.test(url) ? "link" : "request";
}

/** 文字列の content を行に分ける（改行で区切るだけ） */
export function splitLines(content: string): string[] {
  return content.split("\n");
}

function toDocument(obj: ScenarioObject): CaseDocument | null {
  if (typeof obj.content !== "string") return null;
  if (!DOC_IDS.includes(obj.id as DocId)) return null;
  return {
    docId: obj.id as DocId,
    label: obj.label,
    lines: splitLines(obj.content).map((text, line) => ({ line, text })),
  };
}

function toNotification(n: DigitalContent, index: number, targetIndex: number): CaseNotification {
  return {
    index,
    type: n.type,
    sender: n.sender,
    senderAddress: n.senderAddress,
    body: n.body,
    url: n.url,
    urlKind: n.url === undefined ? undefined : classifyUrl(n.url),
    timestamp: n.timestamp,
    isTarget: index === targetIndex,
  };
}

/** スマホ（通知一覧）のオブジェクトを取り出す */
function findSmartphone(scenario: Scenario): DigitalContent[] {
  const phone = scenario.objects.find((o) => o.id === "smartphone");
  if (!phone || typeof phone.content === "string") {
    throw new Error(`scenarioAdapter: シナリオ ${scenario.id} にスマホの通知一覧がありません`);
  }
  return phone.content;
}

/** Scenario → Case。keyPairs.ts の targetIndex と決め手を付ける */
export function toCase(scenario: Scenario): Case {
  const spec = getKeyPairSpec(scenario.id);
  const notifs = findSmartphone(scenario);
  if (spec.targetIndex < 0 || spec.targetIndex >= notifs.length) {
    throw new Error(`scenarioAdapter: シナリオ ${scenario.id} の targetIndex ${spec.targetIndex} が通知の範囲外です`);
  }
  const documents = scenario.objects.map(toDocument).filter((d): d is CaseDocument => d !== null);
  return {
    scenarioId: scenario.id,
    title: scenario.title,
    isFraud: scenario.isFraud,
    difficulty: scenario.difficulty,
    isPractice: scenario.id === 0,
    hint: scenario.hint,
    explanation: scenario.explanation,
    learningPoint: scenario.learningPoint,
    cardEmoji: scenario.cardEmoji,
    keyPoints: scenario.keyPoints,
    documents,
    notifications: notifs.map((n, i) => toNotification(n, i, spec.targetIndex)),
    targetIndex: spec.targetIndex,
    keyPair: spec.keyPair,
  };
}

/** Case の資料を元の content 文字列に戻す（確認スクリプト用） */
export function joinDocument(doc: CaseDocument): string {
  return doc.lines.map((l) => l.text).join("\n");
}
