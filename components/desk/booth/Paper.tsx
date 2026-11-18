"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

export type PaperVariant = "paper" | "phone" | "slip" | "rulebook" | "sticky" | "review";

interface Props {
  title: string;
  variant?: PaperVariant;
  width: number;
  /** 紙の最大の高さ（机の高さに合わせる）。中身はこの中でスクロール */
  maxHeight: number;
  /** つかむ操作の開始。タイトル帯は指でもマウスでも、本文はマウスだけ（指は本文をスクロールに使う） */
  onGrab: (e: ReactPointerEvent, from: "handle" | "body") => void;
  /** 検査モード中は本文をつかめない（項目のタップを優先） */
  inspecting: boolean;
  children: ReactNode;
  /** 本文の下に固定で出すもの（相談票の「返す」など） */
  footer?: ReactNode;
  /** 紙の上に重ねるもの（押印のインクなど）。紙の外にはみ出した分は見えない */
  overlay?: ReactNode;
}

const STYLE: Record<PaperVariant, { paper: string; band: string; text: string }> = {
  paper: { paper: "bg-[var(--desk-paper)]", band: "bg-[var(--desk-paper-shade)] text-[var(--desk-ink)]", text: "text-[var(--desk-ink)]" },
  rulebook: { paper: "bg-[var(--desk-paper)]", band: "bg-[var(--desk-navy)] text-white", text: "text-[var(--desk-ink)]" },
  slip: { paper: "bg-[#e9e3cf]", band: "bg-[var(--desk-wood-light)] text-white", text: "text-[var(--desk-ink)]" },
  sticky: { paper: "bg-[#f6e58f]", band: "bg-[#e9c24a] text-[var(--desk-ink)]", text: "text-[var(--desk-ink)]" },
  review: { paper: "bg-[var(--desk-paper)]", band: "bg-[var(--desk-green)] text-white", text: "text-[var(--desk-ink)]" },
  phone: { paper: "bg-[#2b2a33]", band: "bg-[var(--desk-ink)] text-[var(--desk-paper)]", text: "text-[var(--desk-ink)]" },
};

// 机の上の紙1枚の外枠（タイトル帯＝つかむ場所、本文＝スクロール）。位置と重なり順は親（Desk）が決める
export function Paper({ title, variant = "paper", width, maxHeight, onGrab, inspecting, children, footer, overlay }: Props) {
  const st = STYLE[variant];
  return (
    <div
      className={`desk-paper relative flex flex-col overflow-hidden ${st.paper} ${variant === "phone" ? "rounded-xl border-4 border-[var(--desk-ink)]" : "rounded-[2px]"}`}
      style={{ width, maxHeight }}
    >
      <div
        className={`font-pixel flex min-h-9 shrink-0 cursor-grab touch-none select-none items-center justify-between px-2 text-[15px] font-bold active:cursor-grabbing ${st.band}`}
        onPointerDown={(e) => onGrab(e, "handle")}
      >
        <span className="truncate">{title}</span>
        <span aria-hidden className="opacity-60">
          ⠿
        </span>
      </div>
      <div
        className={`scroll-contain min-h-0 flex-1 overflow-y-auto p-1.5 ${st.text} ${inspecting ? "" : "select-none"}`}
        style={{ touchAction: "pan-y" }}
        onPointerDown={(e) => {
          // ボタン・開閉（確信度・詳しい解説など）を押したときは紙をつかまない
          if ((e.target as HTMLElement).closest("button, summary, a, input")) return;
          if (!inspecting && e.pointerType === "mouse") onGrab(e, "body");
        }}
      >
        {children}
      </div>
      {footer}
      {overlay && <div className="pointer-events-none absolute inset-0">{overlay}</div>}
    </div>
  );
}
