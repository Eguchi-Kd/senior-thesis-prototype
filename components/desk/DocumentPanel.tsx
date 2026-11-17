"use client";

import { ScrollPanel } from "@/components/ui/ScrollHint";
import type { Case, DocId, FieldRef } from "@/lib/desk/types";
import { sameRef } from "@/lib/desk/keyPairs";
import { FieldItem } from "./FieldItem";

interface Props {
  caseData: Case;
  activeDoc: DocId;
  selected: FieldRef[];
  onOpenDoc: (docId: DocId) => void;
  onTap: (ref: FieldRef) => void;
  scrollHint?: boolean;
}

// 左ペイン：相談者の資料（カレンダー・メモ・ポスター）。タブで前面化し、行ごとにタップできる
export function DocumentPanel({ caseData, activeDoc, selected, onOpenDoc, onTap, scrollHint = true }: Props) {
  const doc = caseData.documents.find((d) => d.docId === activeDoc) ?? caseData.documents[0];
  const orderOf = (ref: FieldRef) => selected.findIndex((r) => sameRef(r, ref));
  return (
    <section className="flex min-h-0 flex-col" aria-label="相談者の資料">
      <div className="flex gap-1 px-1" role="tablist">
        {caseData.documents.map((d) => {
          const active = d.docId === doc.docId;
          return (
            <button
              key={d.docId}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onOpenDoc(d.docId)}
              className={`font-pixel min-h-11 flex-1 rounded-t-lg border-x border-t px-2 text-base font-bold ${
                active
                  ? "border-[var(--desk-paper-shade)] bg-[var(--desk-paper)] text-[var(--desk-ink)]"
                  : "border-transparent bg-[var(--desk-paper-shade)]/50 text-[var(--desk-paper)]/90"
              }`}
            >
              {d.label}
            </button>
          );
        })}
      </div>
      <ScrollPanel hint={scrollHint} fade="from-[#f1ede2]" className="min-h-0 flex-1 rounded-b-lg rounded-tr-lg bg-[var(--desk-paper)] p-2">
        <div className="flex flex-col gap-1.5">
          {doc.lines.map((l) => {
            const ref: FieldRef = { side: "doc", docId: doc.docId, line: l.line };
            return <FieldItem key={l.line} fieldRef={ref} text={l.text} order={orderOf(ref)} onTap={onTap} />;
          })}
        </div>
      </ScrollPanel>
    </section>
  );
}
