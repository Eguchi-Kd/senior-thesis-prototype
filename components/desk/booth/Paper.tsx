"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

/** 書類ごとの見た目。外枠・背景・タイトル帯だけを変え、中身（証拠の文面）は変えない */
export type PaperVariant = "calendar" | "memo" | "poster" | "phone" | "slip" | "bulletin" | "sticky" | "review";

interface Props {
  title: string;
  variant: PaperVariant;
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

// 帯の色・本文の背景は desk.css の .paper-<variant> で描く（リング綴じ・画びょう・テープなどの飾りもそこ）
const BAND: Record<PaperVariant, string> = {
  calendar: "bg-[var(--desk-red)] text-white",
  memo: "bg-[#e8e2cf] text-[var(--desk-ink)]",
  poster: "bg-[var(--desk-blue)] text-white text-[17px] tracking-wider",
  phone: "bg-[#111015] text-[var(--desk-paper)]",
  slip: "bg-[var(--desk-wood-light)] text-white",
  bulletin: "bg-[var(--desk-ink)] text-[var(--desk-paper)] tracking-[0.2em]",
  sticky: "bg-[#efd36b] text-[var(--desk-ink)]",
  review: "bg-[var(--desk-green)] text-white",
};

/** 帯の右端に添える小さな飾り（スマホの状態バー・帳票の番号など） */
function bandMark(variant: PaperVariant): ReactNode {
  switch (variant) {
    case "phone":
      return <span className="text-[12px] font-normal opacity-80">12:34 ▮▮▮ ▭</span>;
    case "slip":
      return <span className="text-[12px] font-normal opacity-80">No. 0001</span>;
    case "bulletin":
      return <span className="text-[12px] font-normal tracking-normal opacity-80">第一号</span>;
    default:
      return (
        <span aria-hidden className="opacity-60">
          ⠿
        </span>
      );
  }
}

// 机の上の紙1枚の外枠（タイトル帯＝つかむ場所、本文＝スクロール）。位置と重なり順は親（DeskDoc）が決める。
// 外側の箱（.paper-<variant>）は飾り（紙の外へはみ出す画びょう・クリップなど）のためにはみ出しを許し、
// 内側の箱（.desk-paper）で角と中身を切り取る。.desk-paper の最初の子がタイトル帯
export function Paper({ title, variant, width, maxHeight, onGrab, inspecting, children, footer, overlay }: Props) {
  return (
    <div className={`paper-${variant} relative`} style={{ width, maxHeight }}>
      <div className="desk-paper relative flex flex-col overflow-hidden" style={{ maxHeight }}>
        <div
          className={`font-pixel flex min-h-9 shrink-0 cursor-grab touch-none select-none items-center justify-between gap-2 px-2 text-[15px] font-bold active:cursor-grabbing ${BAND[variant]}`}
          onPointerDown={(e) => onGrab(e, "handle")}
        >
          <span className="truncate">{title}</span>
          {bandMark(variant)}
        </div>
        <div
          className={`paper-body scroll-contain min-h-0 flex-1 overflow-y-auto p-1.5 text-[var(--desk-ink)] ${inspecting ? "" : "select-none"}`}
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
        {overlay && <div className="pointer-events-none absolute inset-0 overflow-hidden">{overlay}</div>}
      </div>
    </div>
  );
}
