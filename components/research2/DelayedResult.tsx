"use client";

import { useEffect, useMemo, useState } from "react";
import { Portrait } from "@/components/desk/Portrait";
import { asset } from "@/lib/basePath";
import { STUDY2_TEMPLATES } from "@/lib/research2/items";
import { PRE_AVERAGE_CORRECT, PRE_AVERAGE_N, PRE_AVERAGES, PRE_STATS } from "@/lib/research2/preStats.generated";
import { RATING_LABELS, type ClueField, type RatingTestItem } from "@/lib/research2/testItems";
import type { Study2Answer } from "@/store/study2Store";

// 遅延テスト（ふりかえりテスト）の終了画面（2026-12-18）。
// メイン1：初回テスト（事前）と今回の成績の比較。メイン2：成績から決めたタイプ別のアドバイスと、検証へのお礼。
// 全問の答え合わせは最初は閉じておき、開くと問題ごとの一覧（初回・今回の正誤）が出る。各問題を開くと解説が出る。
// 初回の結果はブラウザから Firestore を読めないため、analysis/build_delayed_prestats.py が作った表から引く。

/** 手口の名前（答え合わせの一覧で使う） */
const TACTIC_LABEL: Record<string, string> = {
  delivery: "宅配の通知",
  warning: "セキュリティ警告",
  family: "家族からの連絡",
  account: "アカウントの通知",
};

/** 手口のアイコン（ゲームの小物） */
const TACTIC_ICON: Record<string, string> = {
  delivery: "minis/receipt.png",
  warning: "minis/phone.png",
  family: "minis/calendar.png",
  account: "minis/poster.png",
};

/** 相談に来た人たち（ゲームに登場した相談者） */
const VISITORS = ["sato", "ito", "suzuki", "takahashi", "tanaka", "watanabe"];

type PreRecord = Record<string, [number, number, number]>;

/** 参加者コード → 初回テストの記録（コードは SHA-256 の先頭16桁で引く）。見つからなければ null */
function usePreRecord(code: string): { loading: boolean; pre: PreRecord | null } {
  const [state, setState] = useState<{ code: string; pre: PreRecord | null } | null>(null);
  useEffect(() => {
    let alive = true;
    const run = async () => {
      try {
        const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`scam-detective:${code}`));
        const hex = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16);
        if (alive) setState({ code, pre: PRE_STATS[hex] ?? null });
      } catch {
        if (alive) setState({ code, pre: null });
      }
    };
    void run();
    return () => {
      alive = false;
    };
  }, [code]);
  return { loading: state?.code !== code, pre: state?.code === code ? state.pre : null };
}

interface Score {
  total: number;
  fraud: number; // 詐欺を詐欺と見抜けた数
  safe: number; // 正常を正常と判断できた数
  clue: number; // 決め手を当てた数
}

function scoreOf(items: RatingTestItem[], correct: (item: RatingTestItem) => boolean, clue: (item: RatingTestItem) => boolean): Score {
  const s = { total: 0, fraud: 0, safe: 0, clue: 0 };
  for (const item of items) {
    const ok = correct(item);
    if (ok) s.total++;
    if (ok && item.isFraud) s.fraud++;
    if (ok && !item.isFraud) s.safe++;
    if (clue(item)) s.clue++;
  }
  return s;
}

/** タイプ：今回の「詐欺を見抜けた数」と「正常を信じられた数」で決める */
interface TypeInfo {
  name: string;
  catchCopy: string;
  advice: string;
  speaker: "chief" | "senpai";
  icon: string;
}

function typeOf(s: Score, fraudN: number, safeN: number): TypeInfo {
  const fraudOk = s.fraud >= Math.ceil(fraudN * 0.75);
  const safeOk = s.safe >= Math.ceil(safeN * 0.75);
  if (fraudOk && safeOk)
    return {
      name: "ベテラン窓口タイプ",
      catchCopy: "詐欺も本物も、しっかり見分けられています",
      advice: "1週間たっても、控えと通知を見比べる力が残っています。実際のスマホでも「サイト名の右端」「送信元」「自分の予定や操作と合っているか」を確かめる習慣を続けてください。",
      speaker: "chief",
      icon: "props/stamp_blue.png",
    };
  if (fraudOk && !safeOk)
    return {
      name: "慎重な門番タイプ",
      catchCopy: "詐欺は見逃さない。でも本物まで止めがち",
      advice: "詐欺を止める力は十分です。一方で、本物の通知まで疑ってしまう傾向があります。サイト名が公式と一致し、内容が自分の予定や操作と合っていれば、本物の可能性が高いと考えてよいです。止めすぎると、大事な連絡を逃すことにもなります。",
      speaker: "senpai",
      icon: "props/stamp_red.png",
    };
  if (!fraudOk && safeOk)
    return {
      name: "おおらかな相談員タイプ",
      catchCopy: "本物は信じられる。でも詐欺を通しがち",
      advice: "本物を本物と判断する力はあります。詐欺は本物そっくりに作られているので、見た目や名前ではなく、リンクのサイト名の右端（.co.jp と .com の違いなど）や、自分が入れていないアプリ・覚えのない予定でないかを確かめてみてください。",
      speaker: "senpai",
      icon: "props/rulebook.png",
    };
  return {
    name: "直感派タイプ",
    catchCopy: "伸びしろがいちばん大きいタイプ",
    advice: "雰囲気で決めず、控え（自分の予定・公式サイト）と通知を1行ずつ見比べるのが近道です。下の答え合わせで、まちがえた問題の「見分け方」を読んでみてください。1つのコツを覚えるだけで、見分けられる問題がぐっと増えます。",
    speaker: "chief",
    icon: "props/bulb.png",
  };
}

function growthText(pre: number | null, now: number): string {
  if (pre === null) return "初回テストの記録が見つからなかったため、今回の結果だけを表示しています。";
  if (now > pre) return `初回より ${now - pre} 問多く正解しました。研修の内容が1週間後も身についています。`;
  if (now === pre) return "初回と同じ正解数でした。1週間たっても、見分ける力を保てています。";
  return `初回より ${pre - now} 問少なくなりました。1週間たつと忘れることもあります。答え合わせで見分け方をもう一度確かめてみてください。`;
}

// ─── 部品 ───────────────────────────────────

function Pix({ src, size, className = "" }: { src: string; size: number; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element -- 静的書き出し＋ピクセル絵なので next/image の最適化は使わない
  return <img src={asset(`/desk/${src}`)} alt="" width={size} height={size} className={`pixelated inline-block ${className}`} style={{ width: size, height: size }} aria-hidden />;
}

/** 参加者全体の平均を示す赤い縦線（棒の枠の中に置く） */
function AvgLine({ avg, max }: { avg: number | null; max: number }) {
  if (avg === null) return null;
  return <div className="absolute -top-0.5 -bottom-0.5 w-[3px] -translate-x-1/2 rounded-full bg-[var(--desk-red)]" style={{ left: `${(avg / max) * 100}%` }} aria-hidden />;
}

/** 初回と今回を横棒で並べる。avg は参加者全体の初回の平均（赤線） */
function CompareBar({ icon, label, pre, now, max, avg }: { icon: string; label: string; pre: number | null; now: number; max: number; avg: number | null }) {
  const w = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="flex items-center gap-3">
      <Pix src={icon} size={40} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold">
          {label}
          {avg !== null && <span className="ml-2 text-[12px] font-normal text-[var(--desk-red)]">平均 {avg.toFixed(1)}</span>}
        </p>
        {pre !== null && (
          <div className="mt-1 flex items-center gap-2 text-[13px]">
            <span className="w-10 shrink-0 text-[var(--desk-slate)]">初回</span>
            <div className="relative h-3.5 flex-1 rounded-sm bg-[var(--desk-paper-shade)]">
              <div className="h-full rounded-sm bg-[var(--desk-ash)]" style={{ width: w(pre) }} />
              <AvgLine avg={avg} max={max} />
            </div>
            <span className="w-12 shrink-0 text-right tabular-nums">
              {pre}/{max}
            </span>
          </div>
        )}
        <div className="mt-1 flex items-center gap-2 text-[13px]">
          <span className="w-10 shrink-0 font-bold text-[var(--desk-navy)]">今回</span>
          <div className="relative h-3.5 flex-1 rounded-sm bg-[var(--desk-paper-shade)]">
            <div className="h-full rounded-sm bg-[var(--desk-blue)]" style={{ width: w(now) }} />
            <AvgLine avg={avg} max={max} />
          </div>
          <span className="w-12 shrink-0 text-right font-bold tabular-nums">
            {now}/{max}
          </span>
        </div>
      </div>
    </div>
  );
}

function Mark({ ok }: { ok: boolean | null }) {
  if (ok === null) return <span className="text-[var(--desk-slate)]">－</span>;
  return <span className={`text-xl font-black ${ok ? "text-[var(--desk-green)]" : "text-[var(--desk-red)]"}`}>{ok ? "◯" : "✕"}</span>;
}

const ratingLabel = (r: number | undefined) => (r ? RATING_LABELS.find((x) => x.value === r)?.label.replace(/\n/g, "") ?? "" : "");

// 決め手の参照を、カードの中の文字列に戻す
function clueText(item: RatingTestItem, clue: ClueField | "none"): string {
  if (clue === "none") return "特になし／勘";
  if (clue.startsWith("doc:")) return `控え「${item.docLines[Number(clue.slice(4))] ?? ""}」`;
  const n = item.notification;
  switch (clue) {
    case "notif:sender":
      return `送信元「${n.sender}」`;
    case "notif:body":
      return "通知の本文";
    case "notif:url":
      return `リンク「${n.url ?? ""}」`;
    case "notif:time":
      return `受信時刻「${n.time}」`;
  }
  return clue;
}

// ─── 画面 ───────────────────────────────────

export function DelayedResult({ code, items, answers }: { code: string; items: RatingTestItem[]; answers: Study2Answer[] }) {
  const { loading, pre } = usePreRecord(code);
  const ruleOf = useMemo(() => new Map(STUDY2_TEMPLATES.map((t) => [t.twinId, t.rule])), []);
  const answerOf = useMemo(() => new Map(answers.map((a) => [a.twinId, a])), [answers]);

  // 戻り値を返さない（scrollTo の戻り値が後片付けの関数として扱われ、画面が落ちるため）
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const fraudN = items.filter((i) => i.isFraud).length;
  const safeN = items.length - fraudN;
  const now = scoreOf(items, (i) => !!answerOf.get(i.twinId)?.correct, (i) => !!answerOf.get(i.twinId)?.clueCorrect);
  const preScore = pre ? scoreOf(items, (i) => pre[i.twinId]?.[0] === 1, (i) => pre[i.twinId]?.[2] === 1) : null;
  const type = typeOf(now, fraudN, safeN);
  const missed = items.filter((i) => !answerOf.get(i.twinId)?.correct);

  return (
    <main className="desk-surface min-h-dvh px-4 py-6 text-[var(--desk-ink)]">
      <div className="mx-auto max-w-6xl">
        {/* 見出し：窓口の絵と主任・先輩 */}
        <header className="desk-paper relative overflow-hidden bg-[#ece6d2] p-0">
          <div className="relative h-40 w-full sm:h-48">
            {/* eslint-disable-next-line @next/next/no-img-element -- ピクセル絵の背景 */}
            <img src={asset("/desk/bg/counter.png")} alt="" className="pixelated absolute inset-0 h-full w-full object-cover" aria-hidden />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1b1a21]/85 via-[#1b1a21]/50 to-transparent" />
            <div className="absolute inset-y-0 left-0 flex flex-col justify-center px-6 text-[var(--desk-paper)]">
              <p className="font-pixel text-[13px] tracking-[0.3em] text-[var(--desk-yellow)]">スマホ相談窓口　新人研修　／　1週間後</p>
              <h1 className="font-pixel text-3xl font-bold tracking-widest sm:text-4xl">ふりかえりテスト　結果</h1>
              <p className="mt-1 text-[15px]">研修はこれで修了です。おつかれさまでした。</p>
            </div>
            <div className="absolute right-4 bottom-0 hidden items-end gap-2 sm:flex">
              <Portrait id="senpai" fallback="先" size={88} />
              <Portrait id="chief" fallback="主" size={96} />
            </div>
          </div>
        </header>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {/* メイン1：成績 */}
          <section className="desk-paper bg-[#ece6d2] p-5" aria-labelledby="score-title">
            <div className="flex items-center gap-2 border-b-4 border-double border-[var(--desk-ink)] pb-1">
              <Pix src="minis/review.png" size={36} />
              <h2 id="score-title" className="font-pixel text-2xl font-bold tracking-widest">
                あなたの成績
              </h2>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-center">
              <div>
                <p className="text-[13px] text-[var(--desk-slate)]">初回（1週間前）</p>
                <p className="font-pixel text-4xl font-bold text-[var(--desk-slate)] tabular-nums">
                  {loading ? "…" : preScore ? preScore.total : "－"}
                  <span className="text-lg">/{items.length}</span>
                </p>
              </div>
              <span className="font-pixel text-3xl text-[var(--desk-slate)]">→</span>
              <div>
                <p className="text-[13px] font-bold text-[var(--desk-navy)]">今回</p>
                <p className="font-pixel text-5xl font-bold text-[var(--desk-navy)] tabular-nums">
                  {now.total}
                  <span className="text-xl">/{items.length}</span>
                </p>
              </div>
              {preScore && (
                <span
                  className={`font-pixel rounded-sm border-2 border-[var(--desk-ink)] px-2 py-1 text-lg font-bold ${
                    now.total >= preScore.total ? "bg-[var(--desk-yellow)]" : "bg-[var(--desk-paper-shade)]"
                  }`}
                >
                  {now.total > preScore.total ? `+${now.total - preScore.total}` : now.total === preScore.total ? "±0" : `${now.total - preScore.total}`}
                </span>
              )}
            </div>
            <p className="mt-2 text-center text-[15px]">{loading ? "初回の記録を読み込んでいます…" : growthText(preScore?.total ?? null, now.total)}</p>

            <div className="mt-4 space-y-3">
              <CompareBar icon="minis/phone.png" label="正解した問題" pre={preScore?.total ?? null} now={now.total} max={items.length} avg={PRE_AVERAGES?.total ?? null} />
              <CompareBar icon="props/stamp_red.png" label="詐欺を見抜けた" pre={preScore?.fraud ?? null} now={now.fraud} max={fraudN} avg={PRE_AVERAGES?.fraud ?? null} />
              <CompareBar icon="props/stamp_blue.png" label="本物を本物と判断できた" pre={preScore?.safe ?? null} now={now.safe} max={safeN} avg={PRE_AVERAGES?.safe ?? null} />
              <CompareBar icon="props/bulb.png" label="決め手の行を当てた" pre={preScore?.clue ?? null} now={now.clue} max={items.length} avg={PRE_AVERAGES?.clue ?? null} />
            </div>
            {/* シナリオ別（手口ごとに2問） */}
            <p className="mt-4 text-[15px] font-bold">シナリオ別の正解数</p>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {Object.keys(TACTIC_LABEL)
                .filter((t) => items.some((i) => i.tactic === t))
                .map((t) => {
                  const its = items.filter((i) => i.tactic === t);
                  const nowN = its.filter((i) => answerOf.get(i.twinId)?.correct).length;
                  const preN = pre ? its.filter((i) => pre[i.twinId]?.[0] === 1).length : null;
                  return (
                    <div key={t} className="flex items-center gap-2 rounded-sm border-2 border-[var(--desk-ash)] bg-white/60 px-2 py-1.5">
                      <Pix src={TACTIC_ICON[t]} size={28} className="shrink-0" />
                      <span className="min-w-0 flex-1 truncate text-[14px]">{TACTIC_LABEL[t]}</span>
                      <span className="text-[13px] text-[var(--desk-slate)] tabular-nums">{preN === null ? "" : `${preN}→`}</span>
                      <span className="font-bold tabular-nums">
                        {nowN}/{its.length}
                      </span>
                    </div>
                  );
                })}
            </div>
            {PRE_AVERAGE_CORRECT !== null && (
              <p className="mt-4 rounded-sm bg-[var(--desk-paper-shade)] p-2 text-center text-[13px]">
                <span className="mr-1 inline-block h-3 w-[3px] translate-y-0.5 rounded-full bg-[var(--desk-red)] align-baseline" aria-hidden />
                赤線：参加者全体（{PRE_AVERAGE_N}人）の初回の平均（正解数の平均は {PRE_AVERAGE_CORRECT} 問）
              </p>
            )}
          </section>

          {/* メイン2：タイプ別アドバイスとお礼 */}
          <section className="desk-paper flex flex-col bg-[#ece6d2] p-5" aria-labelledby="type-title">
            <div className="flex items-center gap-2 border-b-4 border-double border-[var(--desk-ink)] pb-1">
              <Pix src="minis/hint.png" size={36} />
              <h2 id="type-title" className="font-pixel text-2xl font-bold tracking-widest">
                あなたのタイプ
              </h2>
            </div>
            <div className="mt-4 flex items-center gap-4 rounded-sm border-4 border-[var(--desk-ink)] bg-[var(--desk-yellow)] p-3">
              <Pix src={type.icon} size={64} className="shrink-0" />
              <div>
                <p className="font-pixel text-2xl font-bold tracking-wider">{type.name}</p>
                <p className="text-[15px]">{type.catchCopy}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-3">
              <Portrait id={type.speaker} fallback={type.speaker === "chief" ? "主" : "先"} size={64} />
              <p className="flex-1 rounded-sm bg-white/70 p-3 text-[15px] leading-relaxed">
                <span className="font-pixel text-[13px] font-bold text-[var(--desk-slate)]">{type.speaker === "chief" ? "主任" : "先輩"}　</span>
                {type.advice}
              </p>
            </div>
            {missed.length > 0 && (
              <div className="mt-3 rounded-sm border-2 border-dashed border-[var(--desk-ash)] p-3">
                <p className="flex items-center gap-1 text-[14px] font-bold">
                  <Pix src="props/rulebook.png" size={24} />
                  今回まちがえた問題の見分け方
                </p>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-[14px] leading-snug">
                  {[...new Set(missed.map((i) => ruleOf.get(i.twinId)))].slice(0, 3).map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* お礼 */}
            <div className="mt-4 flex-1 rounded-sm bg-[var(--desk-navy)] p-4 text-center text-[var(--desk-paper)]">
              <div className="flex items-center justify-center gap-2">
                <Pix src="minis/calendar.png" size={32} />
                <p className="font-pixel text-xl font-bold tracking-wider">ご協力ありがとうございました</p>
                <Pix src="minis/bulletin.png" size={32} />
              </div>
              <p className="mt-2 text-[15px] leading-relaxed">
                2回にわたって検証に参加していただき、本当にありがとうございました。
                <br />
                いただいた回答は、卒業論文の大切なデータとして使わせていただきます。
              </p>
              <div className="mt-3 flex flex-wrap items-end justify-center gap-1.5">
                {VISITORS.map((id) => (
                  <Portrait key={id} id={id} expression="happy" fallback="客" size={52} />
                ))}
              </div>
              <p className="mt-2 text-[13px] text-[var(--desk-paper-shade)]">窓口に相談に来たみなさんからも、ありがとう！</p>
            </div>
          </section>
        </div>

        {/* 全問の答え合わせ（最初は閉じておく） */}
        <details className="desk-paper group mt-5 bg-[#ece6d2] p-0">
          <summary className="flex cursor-pointer list-none items-center gap-3 p-4 select-none">
            <Pix src="minis/slip.png" size={36} />
            <span className="font-pixel text-xl font-bold tracking-wider">全問の答え合わせを見る（{items.length}問）</span>
            <span className="ml-auto font-pixel text-lg transition-transform group-open:rotate-90">▶</span>
          </summary>
          <div className="border-t-2 border-[var(--desk-ash)] p-4">
            <p className="text-[13px] text-[var(--desk-slate)]">問題をクリックすると、答えと見分け方の解説が開きます。</p>
            <div className="mt-2 grid grid-cols-[3rem_1fr_4rem_3.5rem_3.5rem_1.5rem] items-center gap-x-2 px-3 text-[13px] font-bold text-[var(--desk-slate)]">
              <span>問</span>
              <span>シナリオ</span>
              <span className="text-center">答え</span>
              <span className="text-center">初回</span>
              <span className="text-center">今回</span>
              <span />
            </div>
            <ol className="mt-1 space-y-2">
              {items.map((item, i) => {
                const a = answerOf.get(item.twinId);
                const p = pre?.[item.twinId];
                return (
                  <li key={item.id}>
                    <details className="group/item rounded-sm border-2 border-[var(--desk-ink)] bg-white">
                      <summary className="grid cursor-pointer list-none grid-cols-[3rem_1fr_4rem_3.5rem_3.5rem_1.5rem] items-center gap-x-2 px-3 py-2 text-[15px] select-none hover:bg-[var(--desk-paper)]">
                        <span className="font-pixel font-bold">{i + 1}</span>
                        <span className="truncate">{TACTIC_LABEL[item.tactic] ?? item.tactic}</span>
                        <span className={`text-center font-bold ${item.isFraud ? "text-[var(--desk-red)]" : "text-[var(--desk-green)]"}`}>{item.isFraud ? "詐欺" : "正常"}</span>
                        <span className="text-center text-lg">
                          <Mark ok={p ? p[0] === 1 : null} />
                        </span>
                        <span className="text-center text-lg">
                          <Mark ok={a ? a.correct : null} />
                        </span>
                        <span className="text-center text-[var(--desk-slate)] transition-transform group-open/item:rotate-90">▶</span>
                      </summary>
                      <div className="border-t border-[var(--desk-ash)] p-3 text-[15px] leading-snug">
                        <div className="grid gap-2 sm:grid-cols-2">
                          <div className="rounded-sm bg-[var(--desk-paper)] p-2">
                            <p className="text-[13px] font-bold text-[var(--desk-slate)]">相談者の控え</p>
                            <ul>
                              {item.docLines.map((l, j) => (
                                <li key={j}>・{l}</li>
                              ))}
                            </ul>
                          </div>
                          <div className="rounded-sm bg-gray-100 p-2">
                            <p className="text-[13px] font-bold text-[var(--desk-slate)]">届いた通知</p>
                            <p>
                              <span className="text-gray-500">送信元　</span>
                              {item.notification.sender}
                            </p>
                            <p>{item.notification.body}</p>
                            {item.notification.url && <p className="font-mono break-all text-blue-700">{item.notification.url}</p>}
                            <p className="text-gray-500">受信　{item.notification.time}</p>
                          </div>
                        </div>
                        <p className="mt-2 font-bold">
                          答え：<span className={item.isFraud ? "text-[var(--desk-red)]" : "text-[var(--desk-green)]"}>{item.isFraud ? "詐欺" : "正常"}</span>
                        </p>
                        <p className="mt-1 text-[14px]">
                          あなたの答え：初回 {p ? `${ratingLabel(p[1])}（${p[0] === 1 ? "正解" : "不正解"}）` : "記録なし"}　／　今回{" "}
                          {a ? `${ratingLabel(a.rating)}（${a.correct ? "正解" : "不正解"}）` : "記録なし"}
                        </p>
                        <p className="mt-1 text-[14px]">決め手：{item.clueAnswer.map((c) => clueText(item, c)).join("／")}</p>
                        {a && <p className="mt-1 text-[14px] text-gray-600">あなたが選んだ決め手：{clueText(item, a.clueField)}</p>}
                        <p className="mt-2 rounded-sm bg-[var(--desk-yellow)]/40 p-2 text-[14px]">
                          <span className="font-bold">見分け方：</span>
                          {ruleOf.get(item.twinId)}
                        </p>
                      </div>
                    </details>
                  </li>
                );
              })}
            </ol>
          </div>
        </details>

        <footer className="mt-6 flex items-end justify-center gap-4 pb-4 opacity-90">
          <Pix src="props/stamphead_red.png" size={48} />
          <Pix src="minis/receipt.png" size={40} />
          <Pix src="minis/poster.png" size={40} />
          <Pix src="props/stamphead_blue.png" size={48} />
        </footer>
      </div>
    </main>
  );
}
