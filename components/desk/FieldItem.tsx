"use client";

import type { FieldRef } from "@/lib/desk/types";
import { refKey } from "@/lib/desk/fieldRef";

interface Props {
  fieldRef: FieldRef;
  text: string;
  /** 項目名（通知の「送信元」など。資料の行では省略） */
  label?: string;
  /** 選択順（0=A, 1=B）。未選択は -1 */
  order: number;
  onTap: (ref: FieldRef) => void;
  /** 相談された通知以外（ダミー）など、控えめに見せる */
  muted?: boolean;
}

const ORDER_LABEL = ["A", "B"];

// 資料の1行／通知の1項目。タップで照合トレイに入れる。data-refkey は LinkOverlay が2点を結ぶ線を引くのに使う。
export function FieldItem({ fieldRef, text, label, order, onTap, muted = false }: Props) {
  const selected = order >= 0;
  return (
    <button
      type="button"
      data-refkey={refKey(fieldRef)}
      aria-pressed={selected}
      onClick={() => onTap(fieldRef)}
      className={`relative w-full min-h-11 rounded-md border px-2.5 py-1.5 text-left transition-colors ${
        selected
          ? "border-[var(--desk-yellow)] bg-[#fff6cc] text-[var(--desk-ink)] shadow-[0_0_0_2px_var(--desk-yellow)]"
          : muted
            ? "border-transparent bg-white/60 text-[var(--desk-slate)] hover:bg-white/80"
            : "border-transparent bg-white/85 text-[var(--desk-ink)] hover:bg-white"
      }`}
    >
      {label && <span className="mr-1.5 text-[13px] font-bold text-[var(--desk-slate)]">{label}</span>}
      <span className="evidence">{text}</span>
      {selected && (
        <span className="font-pixel absolute -top-2 -right-1 rounded bg-[var(--desk-yellow)] px-1.5 text-[13px] font-bold text-[var(--desk-ink)]">
          {ORDER_LABEL[order]}
        </span>
      )}
    </button>
  );
}
