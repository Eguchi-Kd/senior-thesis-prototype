"use client";

import { useEffect, useState } from "react";
import { OrientationButton } from "@/components/ui/OrientationButton";

// 縦向きのスマホ（幅 700px 未満）では案件画面が収まらないため、横向きを促す案内を全面に重ねる。
// 横にすると自動で消える。PC やタブレットの横幅があれば出さない
const QUERY = "(orientation: portrait) and (max-width: 699px)";

export function OrientationGuard() {
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    let mq: MediaQueryList;
    try {
      mq = window.matchMedia(QUERY);
    } catch {
      return; // matchMedia が使えない環境では案内しない
    }
    const update = () => setPortrait(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  if (!portrait) return null;
  return (
    <div
      role="dialog"
      aria-label="横向きにしてください"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-4 bg-[var(--desk-ink)]/95 p-6 text-center text-[var(--desk-paper)]"
    >
      <p className="font-pixel text-5xl" aria-hidden>
        ↻
      </p>
      <p className="font-pixel text-xl font-bold">スマホを横向きにしてください</p>
      <p className="text-base leading-relaxed">資料と通知を横に並べて見比べるため、このゲームは横向きで遊びます。</p>
      <OrientationButton dir="landscape" />
    </div>
  );
}
