"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TapWord } from "./TapWord";
import { RATING_LABELS, ratingToDecision } from "@/lib/research2/testItems";
import type { ClueField, Rating, RatingTestItem } from "@/lib/research2/testItems";

// 研究2の照合判定テスト（評定式）の出題画面。docs/研究2_テスト形式設計.md §2 に対応。
//   1. 相談者の控えと届いた通知を1枚のカードで見せる
//   2. 6段階の双極評定を1タップ（判定と確信度を同時に得る）
//   3. 評定のあと、カードの各行から「決め手」を1タップで選ぶ（「特になし／勘」も可）
// 正誤はここでは見せない（研究1の QuizRunner と同じ方針）。研究1の QuizRunner は変更せず、別コンポーネントにしている。
// 研究2は PC で実施する（docs/研究2_テスト組み込み計画_試行版.md §0 #4）。lg 以上ではカードをスマホの枠に入れ、評定を横1列×6個にする。

export interface RatingQuizResult {
  questionId: string;
  twinId: string;
  tactic: string;
  position: number;
  isFraud: boolean;
  rating: Rating;
  decision: "safe" | "fraud";
  confidence: 1 | 2 | 3;
  correct: boolean;
  clueField: ClueField | "none";
  clueCorrect: boolean;
  reactionTimeMs: number; // 表示開始 → 評定のタップ
  clueTimeMs: number; // 評定のタップ → 決め手のタップ
}

export function RatingQuizRunner({
  items,
  startIndex = 0,
  headerLabel,
  initialRating,
  theme = "default",
  onSubmitOne,
  onComplete,
}: {
  items: RatingTestItem[];
  startIndex?: number;
  headerLabel: string;
  initialRating?: Rating; // 画面確認用：評定済みの状態から始める
  // 研究2は流れ全体を物語でくるむため、背景と見出しだけをゲームの机に合わせる（問題カード・評定・決め手の見た目は変えない）
  theme?: "default" | "desk";
  onSubmitOne: (r: RatingQuizResult) => void;
  onComplete: () => void;
}) {
  const [current, setCurrent] = useState(startIndex);
  const [rating, setRating] = useState<Rating | null>(initialRating ?? null);
  const [locked, setLocked] = useState(false);
  const startRef = useRef(0);
  const ratedRef = useRef(0);

  // 各問の表示開始でRTの計測をリセット
  useEffect(() => {
    startRef.current = performance.now();
    // 画面確認用に評定済みで始める場合は、評定時刻も表示開始にそろえる
    if (initialRating) ratedRef.current = startRef.current;
  }, [current, initialRating]);

  useEffect(() => {
    if (startIndex >= items.length) onComplete();
  }, [startIndex, items.length, onComplete]);

  if (current >= items.length) return null;
  const item = items[current];
  const remaining = items.length - current - 1;

  const choose = (r: Rating) => {
    if (locked) return;
    setRating(r);
    ratedRef.current = performance.now();
  };

  const submit = (clue: ClueField | "none") => {
    if (!rating || locked) return;
    setLocked(true);
    const { decision, confidence } = ratingToDecision(rating);
    onSubmitOne({
      questionId: item.id,
      twinId: item.twinId,
      tactic: item.tactic,
      position: current + 1,
      isFraud: item.isFraud,
      rating,
      decision,
      confidence,
      correct: (decision === "fraud") === item.isFraud,
      clueField: clue,
      clueCorrect: clue !== "none" && item.clueAnswer.includes(clue),
      reactionTimeMs: Math.round(ratedRef.current - startRef.current),
      clueTimeMs: Math.round(performance.now() - ratedRef.current),
    });
    setTimeout(() => {
      if (current < items.length - 1) {
        setCurrent((i) => i + 1);
        setRating(null);
        setLocked(false);
      } else {
        onComplete();
      }
    }, 250);
  };

  // 評定済みならカードの各行が「決め手」のボタンになる
  const asked = rating !== null;
  const rowClass = (active: boolean) =>
    `w-full text-left rounded-lg px-2.5 py-2 min-h-11 transition-colors ${
      active ? "bg-amber-100 hover:bg-amber-200 active:bg-amber-300 ring-1 ring-amber-400 cursor-pointer" : "cursor-default"
    }`;

  const Row = ({ field, children }: { field: ClueField; children: React.ReactNode }) => (
    <button type="button" disabled={!asked || locked} onClick={() => submit(field)} className={rowClass(asked)}>
      {children}
    </button>
  );

  return (
    <div className={`min-h-dvh flex flex-col items-center justify-center px-4 py-5 ${theme === "desk" ? "desk-surface" : "bg-gray-950"}`}>
      <div className="w-full max-w-md lg:max-w-3xl">
        <div className="text-center mb-3">
          <p className={theme === "desk" ? "font-pixel mb-1 text-base tracking-widest text-[var(--desk-paper-shade)]" : "text-gray-400 text-sm mb-1"}>{headerLabel}</p>
          <div className="flex gap-1.5 justify-center mb-1.5">
            {items.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 max-w-8 flex-1 rounded-full transition-colors ${
                  i < current ? "bg-blue-500" : i === current ? "bg-blue-300" : "bg-gray-700"
                }`}
              />
            ))}
          </div>
          <p className="text-white text-base font-bold">
            問 {current + 1} / {items.length}
            <span className="text-gray-400 font-normal ml-2">{remaining > 0 ? `あと ${remaining} 問` : "ラスト1問"}</span>
          </p>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={current}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.2 }}
          >
            {/* カード：相談者の控え ＋ 届いた通知（PC ではスマホの枠の中に出す） */}
            <div className="mb-3 lg:mx-auto lg:max-w-[420px] lg:rounded-[2.25rem] lg:border-[10px] lg:border-gray-700 lg:bg-gray-700 lg:shadow-2xl">
            <div className="bg-white rounded-2xl overflow-hidden shadow-lg">
              <div className="px-3 pt-2.5 pb-2 border-b border-gray-200">
                <p className="text-[12px] font-bold text-emerald-700 mb-1">📒 相談者の控え</p>
                <div className="space-y-0.5">
                  {item.docLines.map((line, i) => (
                    <Row key={i} field={`doc:${i}`}>
                      <span className="text-[14px] text-gray-900 leading-snug">・{line}</span>
                    </Row>
                  ))}
                </div>
              </div>
              <div className="px-3 pt-2 pb-2.5 bg-gray-50">
                <p className="text-[12px] font-bold text-blue-700 mb-1">✉ 届いた通知</p>
                <div className="space-y-0.5 text-[14px] leading-snug">
                  <Row field="notif:sender">
                    <span className="text-gray-500">送信元　</span>
                    <span className="text-gray-900 font-mono break-all">{item.notification.sender}</span>
                  </Row>
                  <Row field="notif:body">
                    <span className="text-gray-900">{item.notification.body}</span>
                  </Row>
                  {item.notification.url && (
                    <Row field="notif:url">
                      <span className="text-gray-500">リンク　</span>
                      <span className="text-blue-700 font-mono break-all">{item.notification.url}</span>
                    </Row>
                  )}
                  <Row field="notif:time">
                    <span className="text-gray-500">受信　</span>
                    <span className="text-gray-900">{item.notification.time}</span>
                  </Row>
                </div>
              </div>
            </div>
            </div>

            {/* 6段階評定（1タップ） */}
            <div className="bg-gray-900 rounded-xl p-2.5 mb-2">
              <p className="text-gray-300 text-sm mb-2 text-center">この通知は？（1つを<TapWord />）</p>
              <div className="grid grid-cols-3 gap-1.5 lg:grid-cols-6">
                {RATING_LABELS.map(({ value, label }) => {
                  const fraud = value >= 4;
                  const selected = rating === value;
                  const base = fraud ? "bg-red-100 text-red-800" : "bg-green-100 text-green-800";
                  const on = fraud ? "bg-red-500 text-white" : "bg-green-500 text-white";
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => choose(value)}
                      className={`min-h-11 whitespace-pre-line px-1 py-2 rounded-lg text-[12px] font-bold leading-tight transition-all ${
                        selected ? `${on} scale-105` : asked ? `${base} opacity-50` : base
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 決め手の指摘（評定後に出る。カードの行をタップ、または「特になし」） */}
            <div className={`bg-gray-900 rounded-xl p-2.5 transition-opacity ${asked ? "opacity-100" : "opacity-30 pointer-events-none"}`}>
              <p className="text-amber-200 text-sm text-center mb-2">
                {asked ? <>決め手はどれ？（控え・通知のどちらの行でもよい。上のカードの行を<TapWord />）</> : "まず上の評定を選んでください"}
              </p>
              <button
                type="button"
                disabled={!asked || locked}
                onClick={() => submit("none")}
                className="w-full min-h-11 rounded-lg bg-gray-800 text-gray-300 text-sm hover:bg-gray-700 active:bg-gray-600"
              >
                特になし／勘で答えた
              </button>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
