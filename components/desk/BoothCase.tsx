"use client";

import { useMemo, useState } from "react";
import { BoothScreen } from "@/components/desk/booth/BoothScreen";
import { scenarioForCase } from "@/lib/desk/days";
import { toCase } from "@/lib/desk/scenarioAdapter";
import { INTERLUDE, SPEAKER_NAME } from "@/lib/desk/story";
import type { CaseLog } from "@/lib/desk/types";

// 窓口の1件。先輩の一言（あれば）は、相談者を呼ぶ前の吹き出しに出す。
// 判定後からの再開（resumeLog）は最初に描いたときだけ見る（通常の判定で後から値が入っても作り直さない）
export function BoothCase(props: {
  scenarioId: number;
  day: number;
  indexInDay: number;
  casesInDay: number;
  order: number;
  trust: number;
  cards: number[];
  resumeLog: CaseLog | null;
  nextLabel: string;
  onDecided: (log: CaseLog) => void;
  onNext: (reviewViewMs: number | null) => void;
}) {
  const [resumeLog] = useState(props.resumeLog);
  const caseData = useMemo(() => toCase(scenarioForCase(props.scenarioId)), [props.scenarioId]);
  const line = INTERLUDE[`${props.day}-${props.indexInDay}`]?.[0];
  return (
    <BoothScreen
      caseData={caseData}
      day={props.day}
      indexInDay={props.indexInDay}
      casesInDay={props.casesInDay}
      order={props.order}
      trust={props.trust}
      cards={props.cards}
      resumeLog={resumeLog}
      idleLine={line ? `${SPEAKER_NAME[line.speaker]}：${line.text}` : undefined}
      nextLabel={props.nextLabel}
      onDecided={props.onDecided}
      onNext={props.onNext}
    />
  );
}
