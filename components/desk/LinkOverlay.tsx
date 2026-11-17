"use client";

import { useEffect, useState, type RefObject } from "react";

interface Props {
  /** 線を引く範囲（案件画面全体）の要素 */
  containerRef: RefObject<HTMLElement | null>;
  /** 選択中の項目の data-refkey（0〜2件） */
  keys: string[];
}

interface Point {
  x: number;
  y: number;
}

// 要素の中心（コンテナ基準）。見えていない（スクロールで隠れた）場合は枠の端に寄せる
function centerOf(el: Element, box: DOMRect): Point {
  const r = el.getBoundingClientRect();
  const x = Math.min(Math.max(r.left + r.width / 2 - box.left, 0), box.width);
  const y = Math.min(Math.max(r.top + r.height / 2 - box.top, 0), box.height);
  return { x, y };
}

// 選んだ2点を結ぶ線（原作の「2点を結ぶ」手触り）。見た目だけで、一致/不一致はプレイヤーが記録する。
// スクロール・リサイズのたびに位置を取り直す。描画はコンテナに重ねた SVG で、操作は透過する
export function LinkOverlay({ containerRef, keys }: Props) {
  const [points, setPoints] = useState<Point[]>([]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || keys.length === 0) {
      setPoints([]);
      return;
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const box = container.getBoundingClientRect();
      const pts: Point[] = [];
      for (const k of keys) {
        const el = container.querySelector(`[data-refkey="${k}"]`);
        if (el) pts.push(centerOf(el, box));
      }
      setPoints(pts);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    // 子要素（ScrollPanel）のスクロールも拾うため capture で受ける
    container.addEventListener("scroll", schedule, { capture: true, passive: true });
    window.addEventListener("resize", schedule);
    const ro = new ResizeObserver(schedule);
    ro.observe(container);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      container.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      ro.disconnect();
    };
  }, [containerRef, keys]);

  if (points.length === 0) return null;
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 z-20 h-full w-full overflow-visible">
      {points.length === 2 && (
        <line
          x1={points[0].x}
          y1={points[0].y}
          x2={points[1].x}
          y2={points[1].y}
          stroke="var(--desk-yellow)"
          strokeWidth={3}
          strokeDasharray="8 6"
          strokeLinecap="round"
        />
      )}
      {points.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={7} fill="var(--desk-yellow)" stroke="var(--desk-ink)" strokeWidth={2} />
      ))}
    </svg>
  );
}
