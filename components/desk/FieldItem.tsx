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
  /** 検査モード中か。false のときは押せない（書類をつかんで動かす操作を優先する） */
  inspecting?: boolean;
}

const ORDER_LABEL = ["A", "B"];

// 資料の1行／通知の1項目。検査モード中だけタップで選べる（選んだ2つが赤い線で結ばれる）。
// data-refkey は InspectOverlay が線を引く位置を探すのに使う。証拠の文面は通常のゴシック体（.evidence）
export function FieldItem({ fieldRef, text, label, order, onTap, muted = false, inspecting = true }: Props) {
  const selected = order >= 0;
  const base = "relative w-full rounded-sm px-2 py-1 text-left";
  const body = (
    <>
      {label && <span className="mr-1.5 text-[13px] font-bold text-[var(--desk-slate)]">{label}</span>}
      <span className="evidence">{text}</span>
      {selected && (
        <span className="font-pixel absolute -top-2 -right-1 rounded-sm bg-[var(--desk-red)] px-1.5 text-[13px] font-bold text-white">
          {ORDER_LABEL[order]}
        </span>
      )}
    </>
  );
  if (!inspecting) {
    return (
      <div data-refkey={refKey(fieldRef)} className={`${base} ${muted ? "text-[var(--desk-slate)]" : "text-[var(--desk-ink)]"}`}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      data-refkey={refKey(fieldRef)}
      aria-pressed={selected}
      onClick={() => onTap(fieldRef)}
      className={`${base} min-h-11 outline-2 -outline-offset-2 transition-colors ${
        selected
          ? "bg-[#ffd9d4] text-[var(--desk-ink)] outline outline-[var(--desk-red)]"
          : `outline-dashed outline-[var(--desk-red)]/50 hover:bg-[#ffece9] ${muted ? "text-[var(--desk-slate)]" : "text-[var(--desk-ink)]"}`
      }`}
    >
      {body}
    </button>
  );
}
