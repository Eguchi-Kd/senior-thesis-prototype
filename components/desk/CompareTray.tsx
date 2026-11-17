"use client";

import type { Case, Comparison, FieldRef, Mark } from "@/lib/desk/types";
import { refLabel, refText } from "@/lib/desk/fieldRef";

interface Props {
  caseData: Case;
  selected: FieldRef[];
  history: { index: number; comparison: Comparison }[];
  onMark: (mark: Mark) => void;
  onClear: () => void;
  onRemove: (index: number) => void;
  onOpenStamp: () => void;
}

function Slot({ caseData, fieldRef: ref, label }: { caseData: Case; fieldRef: FieldRef | undefined; label: string }) {
  return (
    <div
      className={`flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-md border px-2 ${
        ref ? "border-[var(--desk-yellow)] bg-[#fff6cc] text-[var(--desk-ink)]" : "border-dashed border-[var(--desk-ash)] text-[var(--desk-ash)]"
      }`}
    >
      <span className="font-pixel shrink-0 text-[13px] font-bold">{label}</span>
      <p className="min-w-0 flex-1 truncate">
        {ref ? (
          <>
            <span className="font-pixel mr-1 text-[13px] text-[var(--desk-slate)]">{refLabel(caseData, ref)}</span>
            <span className="evidence" style={{ fontSize: 15 }}>
              {refText(caseData, ref)}
            </span>
          </>
        ) : (
          <span className="font-pixel text-sm">項目をタップ</span>
        )}
      </p>
    </div>
  );
}

// 照合トレイ：選んだ2点を並べ、プレイヤーが「一致／不一致」を記録する。システムは正誤を言わない。
// 履歴は最大10件（削除可）。右端にスタンプの引き出しを開くボタン
export function CompareTray({ caseData, selected, history, onMark, onClear, onRemove, onOpenStamp }: Props) {
  const ready = selected.length === 2;
  return (
    <section className="flex flex-col gap-1 rounded-lg bg-[var(--desk-wood-dark)] p-1.5" aria-label="照合トレイ">
      <div className="flex items-stretch gap-1.5">
        <Slot caseData={caseData} fieldRef={selected[0]} label="A" />
        <div className="font-pixel flex items-center text-xl text-[var(--desk-paper)]">⇄</div>
        <Slot caseData={caseData} fieldRef={selected[1]} label="B" />
        <button
          type="button"
          disabled={!ready}
          onClick={() => onMark("match")}
          className="font-pixel min-h-11 rounded-md bg-[var(--desk-green)] px-3 text-base font-bold text-white disabled:opacity-40"
        >
          一致
        </button>
        <button
          type="button"
          disabled={!ready}
          onClick={() => onMark("mismatch")}
          className="font-pixel min-h-11 rounded-md bg-[var(--desk-red)] px-3 text-base font-bold text-white disabled:opacity-40"
        >
          不一致
        </button>
        <button
          type="button"
          disabled={selected.length === 0}
          onClick={onClear}
          className="font-pixel min-h-11 min-w-11 rounded-md bg-[var(--desk-slate)] px-2 text-sm text-white disabled:opacity-40"
          aria-label="選択を外す"
        >
          ✕
        </button>
        <button
          type="button"
          onClick={onOpenStamp}
          className="font-pixel min-h-11 shrink-0 rounded-md border-2 border-[var(--desk-paper)] bg-[var(--desk-navy)] px-3 text-base font-bold text-white"
        >
          スタンプ ▲
        </button>
      </div>
      {history.length > 0 && (
        <ul className="flex gap-1.5 overflow-x-auto pb-0.5" aria-label="照合の履歴">
          {history.map(({ index, comparison }) => (
            <li
              key={index}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[13px] text-white ${
                comparison.mark === "match" ? "bg-[var(--desk-green)]" : "bg-[var(--desk-red)]"
              }`}
            >
              <span className="font-pixel font-bold">{comparison.mark === "match" ? "一致" : "不一致"}</span>
              <span className="max-w-40 truncate">
                {refLabel(caseData, comparison.a)} ⇄ {refLabel(caseData, comparison.b)}
              </span>
              <button
                type="button"
                onClick={() => onRemove(index)}
                aria-label="この履歴を削除"
                // 見た目は小さく、押せる範囲は上下左右に広げる（レイアウトの高さは変えない）
                className="-my-3 -mr-2 ml-0.5 min-w-11 px-2 py-3 font-bold"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
