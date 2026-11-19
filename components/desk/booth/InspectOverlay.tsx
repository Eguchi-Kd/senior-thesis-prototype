"use client";

import { useEffect, useState, type RefObject } from "react";
import type { Mark } from "@/lib/desk/types";

interface Props {
  /** 線を引く範囲（窓口＋机の舞台）の要素 */
  stageRef: RefObject<HTMLElement | null>;
  /** 選択中の項目の data-refkey（0〜2件） */
  keys: string[];
  onMark: (m: Mark) => void;
  onClear: () => void;
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 線が両端から伸びきるまでの時間（参考動画：約0.3秒） */
export const LINK_DRAW_MS = 300;
/** 点線の点の間隔（px） */
const DOT_STEP = 7;
const BUBBLE_W = 220;
/** 点線の濃さ（1＝不透明） */
const DOT_OPACITY = 0.7;
const BUBBLE_H = 52;

// 要素の枠（舞台基準）。スクロールで隠れた部分は舞台の内側に切り詰める
function boxOf(el: Element, stage: DOMRect): Box {
  const r = el.getBoundingClientRect();
  const x = Math.max(r.left - stage.left, 0);
  const y = Math.max(r.top - stage.top, 0);
  const x2 = Math.min(r.right - stage.left, stage.width);
  const y2 = Math.min(r.bottom - stage.top, stage.height);
  return { x, y, w: Math.max(0, x2 - x), h: Math.max(0, y2 - y) };
}

const center = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

/**
 * 直角に折れる経路（A から横へ → B の真上・真下まで → 縦へ B）に沿って、等間隔の点を置く。
 * 各点の出る順番（0〜1）は、近いほうの端からの距離で決める＝両端から同時に伸びて中央でつながる
 */
function dotsAlong(a: { x: number; y: number }, b: { x: number; y: number }) {
  const corner = { x: b.x, y: a.y };
  const seg1 = Math.abs(corner.x - a.x);
  const seg2 = Math.abs(b.y - corner.y);
  const total = seg1 + seg2;
  const dots: { x: number; y: number; order: number }[] = [];
  if (total < 1) return { dots, mid: a };
  for (let d = 0; d <= total; d += DOT_STEP) {
    const p = d <= seg1 ? { x: a.x + Math.sign(corner.x - a.x) * d, y: a.y } : { x: corner.x, y: corner.y + Math.sign(b.y - corner.y) * (d - seg1) };
    dots.push({ ...p, order: Math.min(d, total - d) / (total / 2) });
  }
  const half = total / 2;
  const mid = half <= seg1 ? { x: a.x + Math.sign(corner.x - a.x) * half, y: a.y } : { x: corner.x, y: corner.y + Math.sign(b.y - corner.y) * (half - seg1) };
  return { dots, mid };
}

// 検査モードの見た目（参考動画 docs/吹き出し_アニメーション.mp4 に合わせる）：
// 1点目は白い枠で囲む → 2点目を選ぶと、白い点線が両端から同時に伸びて中央でつながる（約0.3秒、カクカク）→
// 線がつながった時点で中央に札（一致／不一致／✕）が出る（点滅はしない）。一致かどうかはプレイヤーが決める（システムは判定しない）
export function InspectOverlay({ stageRef, keys, onMark, onClear }: Props) {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || keys.length === 0) {
      setBoxes([]);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const sb = stage.getBoundingClientRect();
      setSize({ w: sb.width, h: sb.height });
      const bs: Box[] = [];
      for (const k of keys) {
        const el = stage.querySelector(`[data-refkey="${k}"]`);
        if (el) bs.push(boxOf(el, sb));
      }
      setBoxes(bs);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    stage.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(stage);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      stage.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, [stageRef, keys]);

  if (boxes.length === 0) return null;
  const a = center(boxes[0]);
  const b = boxes[1] ? center(boxes[1]) : null;
  const route = b ? dotsAlong(a, b) : null;
  const bx = route ? Math.min(Math.max(route.mid.x - BUBBLE_W / 2, 4), size.w - BUBBLE_W - 4) : 0;
  const by = route ? Math.min(Math.max(route.mid.y - BUBBLE_H / 2, 4), size.h - BUBBLE_H - 4) : 0;
  // 選び直すたびに演出をやり直す
  const runKey = keys.join("|");

  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-[60] h-full w-full overflow-visible" key={runKey}>
        {/* 選んだ項目の枠：白（外側に濃い縁取りを付けて、明るい紙の上でも見えるようにする） */}
        {boxes.map((bx2, i) => (
          <g key={i}>
            <rect x={bx2.x - 3} y={bx2.y - 3} width={bx2.w + 6} height={bx2.h + 6} fill="none" stroke="var(--desk-ink)" strokeWidth={5} />
            <rect x={bx2.x - 3} y={bx2.y - 3} width={bx2.w + 6} height={bx2.h + 6} fill="rgba(255,255,255,0.18)" stroke="#ffffff" strokeWidth={2} />
          </g>
        ))}
        {/* 白い点線：点ごとに出る時刻をずらし、両端から中央へ伸ばす。書類の文字が透けて読めるよう 70% の濃さ */}
        <g opacity={DOT_OPACITY}>
          {route?.dots.map((d, i) => (
            <rect
              key={i}
              x={d.x - 2}
              y={d.y - 2}
              width={4}
              height={4}
              fill="#ffffff"
              stroke="var(--desk-ink)"
              strokeWidth={1}
              className="inspect-dot"
              // 50ms 刻み（6段階）で出す＝原作のカクカクした伸び方
              style={{ animationDelay: `${Math.round(d.order * (LINK_DRAW_MS / 50)) * 50}ms` }}
            />
          ))}
        </g>
      </svg>
      {route && (
        <div
          key={`bubble-${runKey}`}
          role="group"
          aria-label="照合の記録"
          className="inspect-bubble absolute z-[61] flex items-center gap-1 rounded-sm border-2 border-white bg-[var(--desk-ink)] p-1 shadow-[0_0_0_2px_var(--desk-ink)]"
          style={{ left: bx, top: by, width: BUBBLE_W, animationDelay: `${LINK_DRAW_MS}ms` }}
        >
          <button type="button" onClick={() => onMark("match")} className="font-pixel h-11 flex-1 rounded-sm bg-[var(--desk-green)] text-base font-bold text-white">
            一致
          </button>
          <button type="button" onClick={() => onMark("mismatch")} className="font-pixel h-11 flex-1 rounded-sm bg-[var(--desk-red)] text-base font-bold text-white">
            不一致
          </button>
          <button type="button" onClick={onClear} aria-label="選択を外す" className="font-pixel h-11 w-11 rounded-sm bg-[var(--desk-slate)] text-white">
            ✕
          </button>
        </div>
      )}
    </>
  );
}
