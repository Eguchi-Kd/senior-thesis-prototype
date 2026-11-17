"use client";

import { useEffect } from "react";
import { motion } from "framer-motion";
import { playSound } from "@/lib/desk/sfx";
import { ScrollPanel } from "@/components/ui/ScrollHint";
import type { Case, CaseLog } from "@/lib/desk/types";
import { getPersona, reactionFor } from "@/lib/desk/personas";
import { scoreCase } from "@/lib/desk/scoring";
import { TacticCard } from "./TacticCard";
import { Portrait } from "./Portrait";

interface Props {
  caseData: Case;
  log: CaseLog;
  /** 判定後の信頼度 */
  trust: number;
  /** この案件で手口カードを新しく獲得したか */
  newCard: boolean;
  nextLabel: string;
  onNext: () => void;
  scrollHint?: boolean;
}

const OUTCOME_LABEL = {
  hit: "詐欺を止めた",
  miss: "詐欺を見逃した",
  fa: "本物を止めてしまった",
  cr: "本物を通した",
} as const;

// 判定後の画面：正誤・相談者の反応・信頼度の増減（左）、要点・解説・決め手の照合・手口カード（右）。
// ここで初めて正解が分かる。解説の文面（keyPoints・explanation・learningPoint）は研究1と同一
export function CaseFeedback({ caseData, log, trust, newCard, nextLabel, onNext, scrollHint = true }: Props) {
  const persona = getPersona(caseData.scenarioId);
  const score = scoreCase({ isFraud: caseData.isFraud, decision: log.decision, confidence: log.confidence, hintUsed: log.hintUsed });
  const practice = caseData.isPractice;
  const correct = log.correct;
  const decisionLabel = log.decision === "report" ? "詐欺の疑い" : "問題なし";
  const breakdown = [
    { label: correct ? "正解" : log.outcome === "miss" ? "見逃し" : "止めすぎ", value: score.base },
    ...(score.confidenceBonus !== 0 ? [{ label: `確信度${log.confidence}（高確信）`, value: score.confidenceBonus }] : []),
    ...(score.hintPenalty !== 0 ? [{ label: "ヒント", value: score.hintPenalty }] : []),
  ];
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);

  // 開いたときに一度だけ：正誤の音、少し遅れて手口カード獲得の音（練習は鳴らさない）
  useEffect(() => {
    if (practice) return;
    playSound(correct ? "correct" : "wrong");
    if (!correct || !newCard) return;
    const t = setTimeout(() => playSound("card"), 600);
    return () => clearTimeout(t);
  }, [practice, correct, newCard]);

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid h-dvh grid-cols-[2fr_3fr] gap-2 p-2">
      {/* 左：結果と相談者の反応（枠内でスクロール。ボタンは常に見える） */}
      <section className="flex min-h-0 flex-col gap-2">
        <ScrollPanel hint={false} className="flex min-h-0 flex-1 flex-col gap-2">
        <div
          className={`shrink-0 rounded-lg border-4 p-2 text-center ${
            practice
              ? "border-[var(--desk-ash)] bg-[var(--desk-paper)] text-[var(--desk-ink)]"
              : correct
                ? "border-[var(--desk-green)] bg-[var(--desk-paper)] text-[var(--desk-ink)]"
                : "border-[var(--desk-red)] bg-[var(--desk-paper)] text-[var(--desk-ink)]"
          }`}
        >
          <motion.p
            className="font-pixel text-2xl font-bold"
            initial={{ scale: 0.6 }}
            animate={correct || practice ? { scale: 1 } : { scale: 1, x: [0, -8, 8, -5, 5, 0] }}
            transition={correct || practice ? { type: "spring", stiffness: 300, damping: 14 } : { duration: 0.5 }}
          >
            {practice ? "練習おわり" : correct ? "○ 正解" : "× 不正解"}
          </motion.p>
          <p className="font-pixel mt-1 text-base">
            あなたの判定：<span className="font-bold">{decisionLabel}</span>（確信度 {log.confidence}）
          </p>
          {!practice && <p className="font-pixel text-sm text-[var(--desk-slate)]">{OUTCOME_LABEL[log.outcome]}</p>}
          {practice && <p className="font-pixel text-sm text-[var(--desk-slate)]">練習に正解はありません</p>}
        </div>

        <div className="flex shrink-0 gap-2 rounded-lg bg-[var(--desk-wall)] p-2 text-[var(--desk-ink)]">
          {/* 正解なら安堵、不正解なら困った顔（練習は通常の顔） */}
          <Portrait id={persona.portrait} expression={practice ? "neutral" : correct ? "happy" : "upset"} fallback={persona.name[0]} size={56} />
          <div className="min-w-0">
            <p className="font-pixel text-[13px] font-bold text-[var(--desk-slate)]">
              {persona.name}（{persona.role}）
            </p>
            <p className="mt-0.5 text-base leading-relaxed">「{reactionFor(caseData.scenarioId, log.outcome)}」</p>
          </div>
        </div>

        {!practice && (
          <div className="shrink-0 rounded-lg bg-[var(--desk-wood-dark)] p-2">
            <p className="font-pixel text-[13px] font-bold text-[var(--desk-paper-shade)]">信頼度</p>
            <ul className="font-pixel mt-0.5 text-base">
              {breakdown.map((b) => (
                <li key={b.label} className="flex justify-between">
                  <span>{b.label}</span>
                  <span className={b.value >= 0 ? "text-[#9fd49a]" : "text-[#f0a09a]"}>{sign(b.value)}</span>
                </li>
              ))}
            </ul>
            <p className="font-pixel mt-1 border-t border-[var(--desk-wood-light)] pt-1 text-right text-lg font-bold">
              {sign(log.scoreDelta)} → {trust}
            </p>
          </div>
        )}

        </ScrollPanel>
        <button
          type="button"
          onClick={onNext}
          className="font-pixel min-h-12 w-full shrink-0 rounded-md bg-[var(--desk-navy)] text-lg font-bold text-white"
        >
          {nextLabel} →
        </button>
      </section>

      {/* 右：要点・解説・決め手の照合・手口カード */}
      <ScrollPanel hint={scrollHint} fade="from-[#f1ede2]" className="min-h-0 rounded-lg bg-[var(--desk-paper)] p-3 text-[var(--desk-ink)]">
        {practice ? (
          <div className="text-base leading-relaxed">
            <p className="font-pixel text-lg font-bold">本番も同じ流れです</p>
            <ol className="mt-1 list-decimal pl-5">
              <li>資料のタブを切り替えて、通知と見比べる</li>
              <li>2つの項目をタップして線で結び、「一致」か「不一致」を自分で記録する</li>
              <li>スタンプで「詐欺の疑い」か「問題なし」を押す（確信度も選ぶ）</li>
            </ol>
            <p className="mt-2">本物の通知を止めすぎても、相談者は困ります。見逃しと同じだけ信頼度が下がります。</p>
          </div>
        ) : (
          <>
            {caseData.keyPoints && (
              <div className="flex flex-col gap-1.5">
                {[
                  { icon: "🔎", label: "今回の根拠", text: caseData.keyPoints.basis },
                  { icon: "🔁", label: "見比べた情報", text: caseData.keyPoints.compared },
                  { icon: "✅", label: "次に取る行動", text: caseData.keyPoints.action },
                ].map((k) => (
                  <div key={k.label} className="flex gap-2 rounded-md bg-white/70 p-2">
                    <span className="text-lg leading-none">{k.icon}</span>
                    <div>
                      <p className="font-pixel text-[13px] font-bold text-[var(--desk-slate)]">{k.label}</p>
                      <p className="text-base leading-relaxed">{k.text}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 決め手の照合をプレイヤーがしていたか */}
            <div
              className={`mt-2 rounded-md border-2 p-2 ${
                log.keyPairCompared ? "border-[var(--desk-green)] bg-[#e6f0e4]" : "border-[var(--desk-ash)] bg-white/60"
              }`}
            >
              <p className="font-pixel text-base font-bold">
                {log.keyPairCompared ? "✓ 決め手の照合をしていました" : "– 決め手の照合はしていませんでした"}
              </p>
              <p className="text-[15px] text-[var(--desk-slate)]">
                決め手：{caseData.keyPoints?.compared ?? "（なし）"}
              </p>
            </div>

            <details className="mt-2 rounded-md bg-white/70 p-2">
              <summary className="font-pixel cursor-pointer text-base font-bold">詳しい解説を読む</summary>
              <p className="mt-1 text-base leading-relaxed">{caseData.explanation}</p>
            </details>

            <div className="mt-2">
              <p className="font-pixel mb-1 text-sm font-bold text-[var(--desk-navy)]">
                {correct ? (newCard ? "🎉 手口カードを獲得！" : "📇 手口カード（入手済み）") : "📚 手口カード（正解すると手に入る）"}
              </p>
              {correct ? (
                <TacticCard title={caseData.title} learningPoint={caseData.learningPoint} emoji={caseData.cardEmoji} delay={0.2} />
              ) : (
                <div className="rounded-md border-l-4 border-[var(--desk-blue)] bg-white/70 p-2">
                  <p className="text-base leading-relaxed">{caseData.learningPoint}</p>
                </div>
              )}
            </div>
          </>
        )}
      </ScrollPanel>
    </motion.div>
  );
}
