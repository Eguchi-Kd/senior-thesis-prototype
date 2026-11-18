"use client";

import { useState } from "react";
import type { Case, Comparison } from "@/lib/desk/types";
import { refLabel, refText } from "@/lib/desk/fieldRef";

interface Props {
  caseData: Case;
  history: { index: number; comparison: Comparison }[];
  open: boolean;
  /** 机の右端からの位置（スタンプバーの下） */
  top: number;
  width: number;
  onToggle: () => void;
  onRemove: (index: number) => void;
}

// 照合メモ：検査モードで記録した照合（一致／不一致）を、机の右端にためておく紙。
// 最小化＝右端のタブだけ（件数のバッジ付き）、最大化＝縦長の紙で項目の全文まで読める。
// プレイヤーの記録をそのまま見せるだけで、正誤や決め手かどうかは出さない（判定前に答えを教えない）
export function MemoPanel({ caseData, history, open, top, width, onToggle, onRemove }: Props) {
  const [mismatchFirst, setMismatchFirst] = useState(true);
  const list = mismatchFirst
    ? [...history.filter((h) => h.comparison.mark === "mismatch"), ...history.filter((h) => h.comparison.mark === "match")]
    : history;
  const mismatches = history.filter((h) => h.comparison.mark === "mismatch").length;

  return (
    <>
      {/* 最小化したときのタブ（右端） */}
      {!open && (
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={false}
          aria-label={`照合メモを開く（${history.length}件）`}
          className="font-pixel absolute right-0 z-[146] flex w-10 flex-col items-center gap-1 rounded-l-sm bg-[#e9e3cf] py-2 text-[13px] font-bold text-[var(--desk-ink)] shadow-[0_0_0_2px_var(--desk-ink),-3px_3px_0_rgba(0,0,0,0.4)]"
          style={{ top, writingMode: "vertical-rl" }}
        >
          ◀ 照合メモ
          <span className="rounded-sm bg-[var(--desk-red)] px-0.5 text-[12px] text-white" style={{ writingMode: "horizontal-tb" }}>
            {history.length}
          </span>
        </button>
      )}
      {/* 最大化したときの紙 */}
      {open && (
        <section
          aria-label="照合メモ"
          className="desk-paper absolute bottom-1 right-0 z-[146] flex flex-col bg-[#e9e3cf] text-[var(--desk-ink)]"
          style={{ top, width }}
        >
          <header className="flex min-h-11 shrink-0 items-center gap-1 bg-[var(--desk-wood-light)] px-2 text-white">
            <p className="font-pixel min-w-0 flex-1 truncate text-[15px] font-bold">
              照合メモ（{history.length}件・不一致 {mismatches}）
            </p>
            <button type="button" onClick={() => setMismatchFirst((v) => !v)} className="font-pixel h-9 rounded-sm bg-black/20 px-2 text-[12px]" aria-pressed={mismatchFirst}>
              {mismatchFirst ? "不一致を上に" : "記録した順"}
            </button>
            <button type="button" onClick={onToggle} aria-expanded={true} className="font-pixel h-11 min-w-11 px-2 text-[14px] font-bold">
              ▶ しまう
            </button>
          </header>
          <ol className="scroll-contain min-h-0 flex-1 overflow-y-auto p-1.5">
            {list.length === 0 && <li className="font-pixel p-2 text-[14px] text-[var(--desk-slate)]">まだ記録がありません。「? 照合」で2つの項目を結んで記録しよう。</li>}
            {list.map(({ index, comparison: c }) => (
              <li key={index} className={`mb-1.5 rounded-sm border-l-4 bg-white/70 p-1.5 ${c.mark === "mismatch" ? "border-[var(--desk-red)]" : "border-[var(--desk-green)]"}`}>
                <div className="flex items-center gap-1">
                  <span className="font-pixel text-[12px] text-[var(--desk-slate)]">#{index + 1}</span>
                  <span className={`font-pixel rounded-sm px-1 text-[12px] font-bold text-white ${c.mark === "mismatch" ? "bg-[var(--desk-red)]" : "bg-[var(--desk-green)]"}`}>
                    {c.mark === "mismatch" ? "不一致" : "一致"}
                  </span>
                  <span className="flex-1" />
                  <button type="button" onClick={() => onRemove(index)} aria-label="この記録を消す" className="font-pixel -my-2 h-9 min-w-9 text-[14px] font-bold text-[var(--desk-slate)]">
                    ×
                  </button>
                </div>
                {[c.a, c.b].map((r, i) => (
                  <p key={i} className="mt-0.5 text-[14px] leading-snug">
                    <span className="font-pixel mr-1 text-[12px] font-bold text-[var(--desk-slate)]">
                      {i === 0 ? "A" : "B"} {refLabel(caseData, r)}
                    </span>
                    <span className="evidence" style={{ fontSize: 14 }}>
                      {refText(caseData, r)}
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ol>
        </section>
      )}
    </>
  );
}
