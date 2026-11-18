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
const BUBBLE_W = 220;
const BUBBLE_H = 52;

// 検査モードの見た目：選んだ項目を赤枠で囲み、2つを赤い線で結ぶ。線の中央に「一致／不一致」の吹き出し。
// 一致かどうかはプレイヤーが決める（システムは判定しない＝判定前に答えを教えない）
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
  const mid = b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null;
  const bx = mid ? Math.min(Math.max(mid.x - BUBBLE_W / 2, 4), size.w - BUBBLE_W - 4) : 0;
  const by = mid ? Math.min(Math.max(mid.y - BUBBLE_H / 2, 4), size.h - BUBBLE_H - 4) : 0;

  return (
    <>
      <svg aria-hidden className="pointer-events-none absolute inset-0 z-[60] h-full w-full overflow-visible">
        {boxes.map((bx2, i) => (
          <rect key={i} x={bx2.x - 2} y={bx2.y - 2} width={bx2.w + 4} height={bx2.h + 4} fill="none" stroke="var(--desk-red)" strokeWidth={3} />
        ))}
        {b && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--desk-red)" strokeWidth={3} strokeLinecap="square" />}
      </svg>
      {mid && (
        <div
          role="group"
          aria-label="照合の記録"
          className="absolute z-[61] flex items-center gap-1 rounded-sm border-2 border-[var(--desk-red)] bg-[var(--desk-ink)] p-1"
          style={{ left: bx, top: by, width: BUBBLE_W }}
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
