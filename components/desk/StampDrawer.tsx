"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Confidence, Decision } from "@/lib/desk/types";
import { asset } from "@/lib/basePath";
import { playSound } from "@/lib/desk/sfx";

interface Props {
  open: boolean;
  decision: Decision | null;
  confidence: Confidence | null;
  onClose: () => void;
  onPickDecision: (d: Decision) => void;
  onPickConfidence: (c: Confidence) => void;
  /** 押印アニメーションの後に呼ぶ */
  onStamp: () => void;
}

const CONFIDENCE_LABELS = ["全くわからない", "あまり自信なし", "やや自信あり", "かなり自信あり", "完全に自信あり"];
const STAMP_MS = 650;

// 画面右下から出る引き出し。赤「詐欺の疑い」・青「問題なし」の2スタンプと確信度1〜5。
// decision の値は研究1と同じ（report＝詐欺の疑い、ignore＝問題なし）
export function StampDrawer({ open, decision, confidence, onClose, onPickDecision, onPickConfidence, onStamp }: Props) {
  const [stamping, setStamping] = useState(false);
  const ready = decision !== null && confidence !== null && !stamping;

  const stamp = () => {
    if (!ready) return;
    setStamping(true);
    playSound("stamp");
    // 押印の見た目が終わってから判定後の画面へ
    setTimeout(() => {
      setStamping(false);
      onStamp();
    }, STAMP_MS);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="drawer"
          className="absolute inset-0 z-30 flex items-end justify-end bg-black/40"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={stamping ? undefined : onClose}
        >
          <motion.div
            role="dialog"
            aria-label="判定のスタンプ"
            className="w-full max-w-xl rounded-tl-2xl border-4 border-b-0 border-[var(--desk-wood-light)] bg-[var(--desk-wood-dark)] p-3 text-[var(--desk-paper)]"
            initial={{ y: 240 }}
            animate={{ y: 0 }}
            exit={{ y: 240 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="font-pixel text-base font-bold">判定のスタンプ</p>
              <button type="button" onClick={onClose} disabled={stamping} className="font-pixel min-h-11 px-3 text-base">
                閉じる ▼
              </button>
            </div>
            <div className="mt-1 flex gap-3">
              <StampButton
                active={decision === "report"}
                color="var(--desk-red)"
                icon="/desk/props/stamp_red.png"
                label="詐欺の疑い"
                sub="止める"
                stamping={stamping && decision === "report"}
                onClick={() => onPickDecision("report")}
              />
              <StampButton
                active={decision === "ignore"}
                color="var(--desk-blue)"
                icon="/desk/props/stamp_blue.png"
                label="問題なし"
                sub="通す"
                stamping={stamping && decision === "ignore"}
                onClick={() => onPickDecision("ignore")}
              />
            </div>
            <div className="mt-2">
              <p className="font-pixel text-sm text-[var(--desk-paper-shade)]">
                確信度：{confidence !== null ? CONFIDENCE_LABELS[confidence - 1] : "選んでください"}
              </p>
              <div className="mt-1 flex gap-1.5">
                {([1, 2, 3, 4, 5] as Confidence[]).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => onPickConfidence(n)}
                    className={`font-pixel min-h-11 flex-1 rounded-md text-lg font-bold ${
                      confidence === n ? "bg-[var(--desk-yellow)] text-[var(--desk-ink)]" : "bg-[var(--desk-paper-shade)]/30 text-[var(--desk-paper)]"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={!ready}
              onClick={stamp}
              className="font-pixel mt-2 min-h-12 w-full rounded-md bg-[var(--desk-paper)] text-lg font-bold text-[var(--desk-ink)] disabled:opacity-40"
            >
              {stamping ? "押印中…" : "スタンプを押す"}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StampButton({
  active,
  color,
  icon,
  label,
  sub,
  stamping,
  onClick,
}: {
  active: boolean;
  color: string;
  icon: string;
  label: string;
  sub: string;
  stamping: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="relative min-h-16 flex-1 overflow-hidden rounded-xl border-4 bg-[var(--desk-paper)] px-2 py-1 text-left"
      style={{ borderColor: active ? color : "var(--desk-paper-shade)" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵のスタンプ */}
      <img src={asset(icon)} alt="" width={48} height={48} className="pixelated float-right -mr-1 -mt-1" />
      <span className="font-pixel block text-xl font-bold" style={{ color }}>
        {label}
      </span>
      <span className="font-pixel text-sm text-[var(--desk-slate)]">{sub}</span>
      {/* 押印の見た目：大きく出て縮みながら着地する */}
      {stamping && (
        <motion.span
          aria-hidden
          className="font-pixel pointer-events-none absolute inset-0 flex items-center justify-center text-2xl font-bold"
          style={{ color }}
          initial={{ scale: 2.2, opacity: 0, rotate: -12 }}
          animate={{ scale: 1, opacity: 1, rotate: -8 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
        >
          <span className="rounded-lg border-4 px-3 py-1" style={{ borderColor: color }}>
            {label}
          </span>
        </motion.span>
      )}
    </button>
  );
}
