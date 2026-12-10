"use client";

// 机の上に置く書類の中身。証拠（資料・通知）の文面は scenarioAdapter が写したものをそのまま出す（1文字も変えない）

import type { CaseDocument, CaseNotification, Confidence, Decision, FieldRef, NotifField, Case, CaseLog } from "@/lib/desk/types";
import { useState } from "react";
import { rulesForDay } from "@/lib/desk/days";
import { MORNING, MORNING_STUDY } from "@/lib/desk/story";
import { useDeskStore } from "@/store/deskStore";
import type { Persona } from "@/lib/desk/personas";
import { notifFieldLabel } from "@/lib/desk/fieldRef";
import { sameRef } from "@/lib/desk/keyPairs";
import { scoreCase } from "@/lib/desk/scoring";
import { FieldItem } from "../FieldItem";
import { TacticCard } from "../TacticCard";

interface SelectProps {
  selected: FieldRef[];
  inspecting: boolean;
  onTap: (ref: FieldRef) => void;
}

const orderOf = (selected: FieldRef[], ref: FieldRef) => selected.findIndex((r) => sameRef(r, ref));

/** 資料1枚（カレンダー・メモ・ポスター）。行ごとに選べる */
export function EvidenceBody({ doc, selected, inspecting, onTap }: { doc: CaseDocument } & SelectProps) {
  return (
    <div className="flex flex-col gap-0.5">
      {doc.lines.map((l) => {
        const ref: FieldRef = { side: "doc", docId: doc.docId, line: l.line };
        return <FieldItem key={l.line} fieldRef={ref} text={l.text} order={orderOf(selected, ref)} onTap={onTap} inspecting={inspecting} />;
      })}
    </div>
  );
}

const TYPE_LABEL: Record<CaseNotification["type"], string> = { sms: "SMS", email: "メール", app: "アプリ", system: "画面", alert: "警告" };

function fieldsOf(n: CaseNotification): NotifField[] {
  const f: NotifField[] = ["sender"];
  if (n.senderAddress !== undefined) f.push("senderAddress");
  f.push("body");
  if (n.url !== undefined) f.push("url");
  f.push("timestamp");
  return f;
}

/** 相談者のスマホ。相談された通知を上に、そのほかの通知（ダミー）を下に */
export function PhoneBody({ caseData, selected, inspecting, onTap }: { caseData: Case } & SelectProps) {
  const target = caseData.notifications[caseData.targetIndex];
  const list = [target, ...caseData.notifications.filter((n) => !n.isTarget)];
  return (
    <div className="flex flex-col gap-1.5">
      {list.map((n) => (
        <article key={n.index} className={`rounded-md p-1 ${n.isTarget ? "bg-[#e9e4d6]" : "bg-[#d9d2bf]/75"}`}>
          <p className="font-pixel px-1 text-[13px] font-bold text-[var(--desk-slate)]">
            {n.isTarget ? "★ 相談された通知" : "そのほかの通知"}　<span className="font-normal">{TYPE_LABEL[n.type]}</span>
          </p>
          {fieldsOf(n).map((field) => {
            const ref: FieldRef = { side: "notif", notifIndex: n.index, field };
            return (
              <FieldItem
                key={field}
                fieldRef={ref}
                label={notifFieldLabel(field, n.urlKind)}
                text={n[field] ?? ""}
                order={orderOf(selected, ref)}
                onTap={onTap}
                muted={!n.isTarget}
                inspecting={inspecting}
              />
            );
          })}
        </article>
      ))}
    </div>
  );
}

const CONF_LABEL = ["全くわからない", "あまり自信なし", "やや自信あり", "かなり自信あり", "完全に自信あり"];

/** 押印のインク（相談票の上の、離した位置に付く） */
export function Ink({ decision, x, y, tilt, fresh }: { decision: Decision; x: number; y: number; tilt: number; fresh: boolean }) {
  const color = decision === "report" ? "var(--desk-red)" : "var(--desk-blue)";
  return (
    <span className="absolute" style={{ left: x, top: y, transform: "translate(-50%, -50%)" }}>
      <span
        className={`font-pixel block whitespace-nowrap rounded-md border-4 px-3 py-0.5 text-xl font-bold opacity-90 ${fresh ? "ink-stamp" : ""}`}
        style={{ color, borderColor: color, transform: `rotate(${tilt}deg)` }}
      >
        {decision === "report" ? "詐欺の疑い" : "問題なし"}
      </span>
    </span>
  );
}

/** 相談票：相談者名と相談内容（証拠ではない）・判定の押印欄・確信度欄 */
export function SlipBody({
  persona,
  isPractice,
  decision,
  confidence,
  onConfidence,
  locked,
}: {
  persona: Persona;
  isPractice: boolean;
  decision: Decision | null;
  confidence: Confidence | null;
  onConfidence: (c: Confidence) => void;
  locked: boolean;
}) {
  // 研究モード（研究2）：立場と「・練習」は判定に使わないので出さない（資料の事例ページも名前だけ）
  const studyMode = useDeskStore((st) => st.studyMode);
  return (
    <div className="flex flex-col gap-1.5 text-[var(--desk-ink)]">
      <p className="text-[15px]">
        <span className="font-pixel text-[13px] text-[var(--desk-slate)]">相談者　</span>
        {studyMode ? persona.name : <>{persona.name}（{persona.role}）{isPractice && "・練習"}</>}
      </p>
      <p className="text-[14px] leading-snug">
        <span className="font-pixel text-[13px] text-[var(--desk-slate)]">相談内容　</span>「{persona.intro}」
      </p>
      {/* 押印欄：スタンプをつかんでここ（相談票の上）で離すと押される。インクは離した位置に付く（Paper の overlay） */}
      <div data-ink-target className="relative flex h-14 items-center justify-center border-4 border-double border-[var(--desk-wood-light)] bg-white/40">
        <span className="font-pixel text-[13px] text-[var(--desk-slate)]">{decision === null ? "判定印（スタンプをつかんでここへ）" : ""}</span>
      </div>
      <div>
        <p className="font-pixel text-[13px] text-[var(--desk-slate)]">確信度：{confidence !== null ? CONF_LABEL[confidence - 1] : "丸を付ける"}</p>
        <div className="mt-0.5 flex gap-1">
          {([1, 2, 3, 4, 5] as Confidence[]).map((n) => (
            <button
              key={n}
              type="button"
              disabled={locked}
              onClick={() => onConfidence(n)}
              className={`font-pixel relative h-11 min-w-11 flex-1 rounded-sm border-2 text-lg ${
                confidence === n ? "border-[var(--desk-ink)] bg-white" : "border-[var(--desk-ash)] bg-white/50"
              }`}
              aria-pressed={confidence === n}
            >
              {n}
              {confidence === n && (
                <span aria-hidden className="absolute inset-0.5 rounded-full border-2 border-[var(--desk-red)]" />
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** 窓口だより：日付タブ付きの冊子。各ページはその日の朝の紙と同じ中身（今日から追加のルール、引き続き守ること、主任の一言）。
 *  初めは今日のページを開き、タブで過去の日をめくれる。中身は rulesForDay と MORNING から作る（新しい文は書かない） */
export function BulletinBody({ day, onFlip }: { day: number; onFlip: (day: number) => void }) {
  const [page, setPage] = useState(day);
  // 研究モード（研究2）では3つとも最初から。確認用の ?case= 画面はストアを使わないので通常どおり
  const studyMode = useDeskStore((s) => s.studyMode);
  const rules = rulesForDay(page, studyMode);
  const newRule = rules.find((r) => r.isNew);
  const oldRules = rules.filter((r) => !r.isNew);
  const chiefLine = (studyMode ? MORNING_STUDY : MORNING[page])?.[0]?.text;
  const days = Array.from({ length: day }, (_, i) => i + 1);
  return (
    <div className="text-[var(--desk-ink)]">
      {days.length > 1 && (
        <div className="mb-1 flex gap-1" role="tablist" aria-label="窓口だよりの日付">
          {days.map((d) => (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={d === page}
              onClick={() => {
                if (d === page) return;
                setPage(d);
                onFlip(d);
              }}
              className={`font-pixel h-9 min-w-11 flex-1 rounded-t-sm border-2 border-b-0 px-1 text-[13px] font-bold ${
                d === page ? "border-[var(--desk-ink)] bg-white" : "border-[var(--desk-ash)] bg-[var(--desk-paper-shade)] text-[var(--desk-slate)]"
              }`}
            >
              {d === day ? `${d}日目（今日）` : `${d}日目`}
            </button>
          ))}
        </div>
      )}
      <p className="font-pixel border-b-4 border-double border-[var(--desk-ink)] pb-0.5 text-center text-lg font-bold tracking-widest">
        {studyMode ? "窓口だより" : `窓口だより　研修${page}日目`}
      </p>
      {newRule && (
        <div className="mt-1">
          <p className="font-pixel inline-block bg-[var(--desk-red)] px-1 text-[12px] font-bold text-white">{page === day ? "本日から追加" : `${page}日目に追加`}</p>
          <p className="font-pixel mt-0.5 text-[15px] font-bold leading-snug">{newRule.text}</p>
        </div>
      )}
      {oldRules.length > 0 && (
        <div className="mt-1 border-t border-[var(--desk-ash)] pt-1">
          <p className="font-pixel text-[12px] font-bold text-[var(--desk-slate)]">{newRule ? "引き続き守ること" : "今日の確認ルール"}</p>
          <ul className="list-disc pl-5 text-[14px] leading-snug">
            {oldRules.map((r) => (
              <li key={r.id}>{r.text}</li>
            ))}
          </ul>
        </div>
      )}
      {chiefLine && <p className="mt-1 border-t border-[var(--desk-ash)] pt-1 text-[14px] leading-snug">主任より　{chiefLine}</p>}
    </div>
  );
}

/** 先輩のメモ（ヒント）：シナリオの hint をそのまま */
export function HintBody({ hint, penalty }: { hint: string; penalty: number }) {
  return (
    <div className="text-[var(--desk-ink)]">
      <p className="text-[15px] leading-relaxed">{hint}</p>
      <p className="font-pixel mt-1 text-[13px] text-[var(--desk-slate)]">ヒントを使ったので信頼度 {penalty}</p>
    </div>
  );
}

const OUTCOME_LABEL = { hit: "詐欺を止めた", miss: "詐欺を見逃した", fa: "本物を止めてしまった", cr: "本物を通した" } as const;

/** 解説メモ：判定後に机へ出る。研究1と同じ keyPoints・explanation・learningPoint をそのまま（研究2は lib/research2/conciseText.ts の短い文面に差し替えて渡される） */
export function ReviewBody({ caseData, log, trust, newCard }: { caseData: Case; log: CaseLog; trust: number; newCard: boolean }) {
  const practice = caseData.isPractice;
  // 研究モード（研究2）：練習の手順は練習中の案内で、止めすぎのコストは導入で伝えているので、練習の後は見出しだけにする。
  // 照合は任意の補助機能なので、決め手の照合をしたかどうかも出さない
  const studyMode = useDeskStore((st) => st.studyMode);
  if (practice && studyMode) {
    return <p className="font-pixel text-lg font-bold text-[var(--desk-ink)]">練習おわり</p>;
  }
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  if (practice) {
    return (
      <div className="text-[15px] leading-relaxed text-[var(--desk-ink)]">
        <p className="font-pixel text-lg font-bold">練習おわり（正解はありません）</p>
        <ol className="mt-1 list-decimal pl-5">
          <li>カウンターの書類を机へ出す（引っぱる／タップ）</li>
          <li>「照合」で2つの項目を結び、「一致」か「不一致」を自分で記録する</li>
          <li>スタンプを出して相談票に押し、確信度に丸を付けて窓口へ返す</li>
        </ol>
        <p className="mt-1">本物の通知を止めすぎても、相談者は困ります。見逃しと同じだけ信頼度が下がります。</p>
      </div>
    );
  }
  const score = scoreCase({ isFraud: caseData.isFraud, decision: log.decision, confidence: log.confidence, hintUsed: log.hintUsed });
  return (
    <div className="flex flex-col gap-1.5 text-[var(--desk-ink)]">
      <div className={`rounded-sm border-2 p-1.5 ${log.correct ? "border-[var(--desk-green)]" : "border-[var(--desk-red)]"}`}>
        <p className="font-pixel text-xl font-bold">{log.correct ? "○ 正解" : "× 不正解"}</p>
        <p className="text-[15px]">
          判定：{log.decision === "report" ? "詐欺の疑い" : "問題なし"}（確信度 {log.confidence}）— {OUTCOME_LABEL[log.outcome]}
        </p>
        <p className="font-pixel text-[13px] text-[var(--desk-slate)]">
          信頼度 {sign(score.base)}
          {score.confidenceBonus !== 0 && `　高確信 ${sign(score.confidenceBonus)}`}
          {score.hintPenalty !== 0 && `　ヒント ${sign(score.hintPenalty)}`}　→ {trust}
        </p>
      </div>
      {caseData.keyPoints &&
        [
          { icon: "🔎", label: "今回の根拠", text: caseData.keyPoints.basis },
          { icon: "🔁", label: "見比べた情報", text: caseData.keyPoints.compared },
          { icon: "✅", label: "次に取る行動", text: caseData.keyPoints.action },
        ].map((k) => (
          <div key={k.label} className="flex gap-1.5 rounded-sm bg-white/70 p-1.5">
            <span className="leading-none">{k.icon}</span>
            <div>
              <p className="font-pixel text-[12px] font-bold text-[var(--desk-slate)]">{k.label}</p>
              <p className="text-[15px] leading-snug">{k.text}</p>
            </div>
          </div>
        ))}
      {!studyMode && (
        <p className={`font-pixel rounded-sm p-1.5 text-[14px] ${log.keyPairCompared ? "bg-[#e6f0e4]" : "bg-white/60"}`}>
          {log.keyPairCompared ? "✓ 決め手の照合をしていました" : "– 決め手の照合はしていませんでした"}
        </p>
      )}
      <details className="rounded-sm bg-white/70 p-1.5">
        <summary className="font-pixel cursor-pointer text-[14px] font-bold">詳しい解説を読む</summary>
        <p className="mt-1 text-[15px] leading-relaxed">{caseData.explanation}</p>
      </details>
      {log.correct ? (
        <div>
          <p className="font-pixel mb-1 text-[13px] font-bold text-[var(--desk-navy)]">{newCard ? "🎉 手口カードを獲得！" : "📇 手口カード（入手済み）"}</p>
          <TacticCard title={caseData.title} learningPoint={caseData.learningPoint} emoji={caseData.cardEmoji} delay={0.2} />
        </div>
      ) : (
        <div className="rounded-sm border-l-4 border-[var(--desk-blue)] bg-white/70 p-1.5">
          <p className="font-pixel text-[12px] font-bold text-[var(--desk-blue)]">学習ポイント（正解すると手口カードになる）</p>
          <p className="text-[15px] leading-relaxed">{caseData.learningPoint}</p>
        </div>
      )}
    </div>
  );
}
