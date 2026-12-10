"use client";

import { useCallback, useState } from "react";
import { Portrait } from "@/components/desk/Portrait";
import { RatingQuizRunner } from "@/components/ui/RatingQuizRunner";
import { SPEAKER_NAME } from "@/lib/desk/story";
import { sampleRatingItems } from "@/lib/research2/testItems";
import type { LearnKind } from "@/lib/research2/design";
import { useStudy2SaveStatus } from "@/lib/research2/logger";
import { BLOCK_FRAME, DONE_FRAME, TEST_FRAME, type StoryLine } from "@/lib/research2/story";
import { PLAY_STYLES, type PlayStyleResult } from "@/lib/research2/playStyle";
import type { Study2Survey, TlxRecord } from "@/store/study2Store";

// 研究2（/study）のゲーム・資料・テスト以外の画面：同意、テストの説明（＋練習1問）、学習ブロックの前の掲示、負荷の評定、アンケート、終了。
// 流れ全体を「スマホ相談窓口の新人研修」の物語でくるむ（台詞は lib/research2/story.ts）。背景と紙はゲームと同じ見た目にする。
// ただし同意・負荷の評定・アンケートの文言は物語に入れず中立のまま。テストの問題カードも中立のまま（RatingQuizRunner）。
// 文言は試行版。同意の文面は倫理審査で承認されたものに差し替えるまで本実験に使わない（計画 §4）。

const panel = "w-full max-w-2xl rounded-2xl bg-gray-900 p-6 text-gray-100 shadow-xl";
const primary = "min-h-12 rounded-lg bg-blue-600 px-6 text-lg font-bold text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-gray-700 disabled:text-gray-400";

const paper = "desk-paper w-full max-w-2xl bg-[#ece6d2] p-6 text-[var(--desk-ink)]";
const deskButton =
  "font-pixel min-h-12 rounded-sm border-4 border-[var(--desk-ink)] bg-[var(--desk-yellow)] px-6 text-lg font-bold text-[var(--desk-ink)] hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40";

/** ゲームと同じ机の背景 */
export function Screen({ children }: { children: React.ReactNode }) {
  return <main className="desk-surface flex min-h-dvh items-center justify-center px-4 py-8">{children}</main>;
}

/** 紙の見出し（小見出し＋大見出し） */
function PaperHeader({ kicker, title }: { kicker: string; title: string }) {
  return (
    <header className="border-b-4 border-double border-[var(--desk-ink)] pb-1 text-center">
      <p className="font-pixel text-[13px] tracking-[0.3em] text-[var(--desk-slate)]">スマホ相談窓口　新人研修　／　{kicker}</p>
      <h1 className="font-pixel text-3xl font-bold tracking-widest">{title}</h1>
    </header>
  );
}

/** 主任・先輩の一言（顔つき） */
function StoryNote({ line }: { line: StoryLine }) {
  return (
    <section className="mt-3 flex gap-3 border-b border-[var(--desk-ash)] pb-3">
      <Portrait id={line.speaker} fallback={SPEAKER_NAME[line.speaker][0]} size={56} />
      <p className="text-[16px] leading-relaxed">
        <span className="font-pixel text-[13px] font-bold text-[var(--desk-slate)]">{SPEAKER_NAME[line.speaker]}　</span>
        {line.text}
      </p>
    </section>
  );
}

/**
 * 同意（説明書は事前に配布。画面では確認だけ）。
 * group は URL で指定したとき（試験用）だけ表示する。自動割付では同意を押したときにグループが決まるので、決まるまでボタンを止めて待つ
 */
export function ConsentStep({ group, onAgree }: { group: number | null; onAgree: () => void | Promise<void> }) {
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Screen>
      <div className={panel}>
        {group !== null && <p className="mb-3 text-right text-xs text-gray-500">実験者確認：グループ {group}</p>}
        <h1 className="text-2xl font-bold">研究への参加の確認</h1>
        <p className="mt-1 text-sm text-amber-300">【試行版の仮の文面】倫理審査で承認された文面に差し替えてから本実験に使う</p>
        <ul className="mt-4 list-disc space-y-1.5 pl-6 text-[16px] leading-relaxed text-gray-200">
          <li>配布した研究の説明書の内容を確認しました。</li>
          <li>所要時間は約20分です。途中でやめても不利益はありません。</li>
          <li>回答は名前と結び付けずに保存し、研究の目的にだけ使います。</li>
          <li>1週間後に、5分ほどの短いテストへのご協力をお願いします（任意）。</li>
        </ul>
        <label className="mt-5 flex cursor-pointer items-center gap-3 text-lg">
          <input type="checkbox" className="h-6 w-6" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          上記を確認し、参加に同意します
        </label>
        <div className="mt-6 text-right">
          <button
            type="button"
            disabled={!checked || busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onAgree();
              } finally {
                setBusy(false);
              }
            }}
            className={primary}
          >
            {busy ? "準備しています…" : "同意して始める →"}
          </button>
        </div>
      </div>
    </Screen>
  );
}

/** 確認テストの説明（物語の掲示）。withPractice なら練習1問（記録しない）を解いてから本番へ */
export function TestIntro({ phase, withPractice, onStart }: { phase: keyof typeof TEST_FRAME; withPractice: boolean; onStart: () => void }) {
  const [practicing, setPracticing] = useState(false);
  const finishPractice = useCallback(() => onStart(), [onStart]);
  const f = TEST_FRAME[phase];
  if (practicing) {
    return <RatingQuizRunner items={[sampleRatingItems[0]]} headerLabel={`${f.title}　練習問題（記録しません）`} theme="desk" onSubmitOne={() => {}} onComplete={finishPractice} />;
  }
  return (
    <Screen>
      <article className={paper}>
        <PaperHeader kicker={f.kicker} title={f.title} />
        <StoryNote line={f.line} />
        <p className="mt-3 text-[17px] font-bold">全部で8問、約2分です。直感で、1問15秒ほどで答えてください。</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-6 text-[16px] leading-relaxed">
          <li>「相談者の控え」と「届いた通知」を見比べ、6つのボタンから1つ選びます。</li>
          <li>判断の決め手になった行を1つクリックします（なければ「特になし／勘で答えた」）。</li>
        </ol>
        {/* 家族の手口の問題は送信元が名前か番号かで判断するため、この前提だけは残す（問題 v0 の監査で必要とされた） */}
        <p className="mt-3 rounded-sm bg-[var(--desk-paper-shade)] p-2.5 text-[15px] leading-relaxed">送信元が名前なら連絡先に登録済み、電話番号なら未登録の相手です。</p>
        <div className="mt-5 text-right">
          {withPractice ? (
            <button type="button" onClick={() => setPracticing(true)} className={deskButton}>
              練習問題を1問解く →
            </button>
          ) : (
            <button type="button" onClick={onStart} className={deskButton}>
              はじめる →
            </button>
          )}
        </div>
      </article>
    </Screen>
  );
}

/** 学習ブロックの前の掲示（研修 1/2・2/2）。ゲームと資料で同じ形にする */
export function BlockIntro({ kind, index, onStart }: { kind: LearnKind; index: number; onStart: () => void }) {
  const f = BLOCK_FRAME[kind];
  return (
    <Screen>
      <article className={paper}>
        <PaperHeader kicker={`研修 ${index + 1} / 2`} title={f.title} />
        <StoryNote line={f.line} />
        <p className="mt-3 text-[17px] leading-relaxed">{f.what}</p>
        <div className="mt-5 text-right">
          <button type="button" onClick={onStart} className={deskButton}>
            はじめる →
          </button>
        </div>
      </article>
    </Screen>
  );
}

/**
 * スライダー式の回答（負荷の評定・アンケート）。
 * 最初はつまみを出さない（未回答）。真ん中に置いて始めると、動かさずに進んだ人の回答が「中間」として記録され、
 * 本当に選んだ回答と区別できなくなるため。つまみを動かす・トラックをクリックすると回答が決まる。
 * トラックのちょうど現在値（未回答時は中央）をクリックすると change が起きないので、ボタンを離した時点でも値を取る。
 */
function SliderScale({
  label,
  min,
  max,
  value,
  onChange,
  low,
  high,
  marks,
}: {
  label: string;
  min: number;
  max: number;
  value: number | null;
  onChange: (v: number) => void;
  low?: string;
  high?: string;
  /** 目盛りごとの言葉（Likert）。あれば選んだ位置の言葉を強調する */
  marks?: string[];
}) {
  const take = (e: { currentTarget: HTMLInputElement }) => onChange(Number(e.currentTarget.value));
  const steps = max - min + 1;
  // 目盛りはつまみの中心と同じ位置に置く。つまみ（幅 THUMB px）の中心は両端から THUMB/2 内側までしか動かない
  const at = (i: number) => `calc(${THUMB / 2}px + (100% - ${THUMB}px) * ${i / (steps - 1)})`;
  const slider = (
    <div>
      <input
        type="range"
        min={min}
        max={max}
        step={1}
        value={value ?? Math.round((min + max) / 2)}
        onChange={take}
        onPointerUp={take}
        onKeyUp={take}
        aria-label={label}
        aria-valuetext={value === null ? "未回答" : marks ? marks[value - min].replace(/\n/g, "") : String(value)}
        className={`study-slider w-full ${value === null ? "is-unset" : ""}`}
      />
      {/* 段階の目盛り（パイロット1：無段階に見えたため）。負荷は5段ごとに長く数字付き */}
      <div aria-hidden className="relative h-4">
        {Array.from({ length: steps }, (_, i) => {
          const major = marks !== undefined || i % 5 === 0;
          return (
            <span key={i} className="absolute top-0 flex -translate-x-1/2 flex-col items-center" style={{ left: at(i) }}>
              <span className={`w-px ${major ? "h-2.5 bg-gray-400" : "h-1.5 bg-gray-600"} ${value === min + i ? "!bg-amber-300" : ""}`} />
              {marks === undefined && major && <span className="text-[10px] leading-none text-gray-500">{min + i}</span>}
            </span>
          );
        })}
      </div>
    </div>
  );
  if (marks) {
    // 言葉の列（等幅の列の中央）とつまみの位置をそろえるため、スライダーの左右に「列の半分 − つまみの半径」の余白を取る
    return (
      <div>
        <div style={{ paddingInline: `calc(${50 / steps}% - ${THUMB / 2}px)` }}>{slider}</div>
        <div className="grid text-center text-xs leading-tight" style={{ gridTemplateColumns: `repeat(${steps}, minmax(0, 1fr))` }}>
          {marks.map((m, i) => (
            // 言葉は \n の位置でだけ改行する（幅が狭いと「い」だけが3行目に落ちるため、自動の折り返しはしない）
            <span key={i} className={`whitespace-pre text-[11px] ${value === min + i ? "font-bold text-amber-300" : "text-gray-400"}`}>
              {m}
            </span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div>
      {slider}
      <div className="mt-0.5 flex justify-between text-xs text-gray-400">
        <span>{low}</span>
        <span className={value === null ? "text-gray-500" : "font-bold text-amber-300"}>{value === null ? "未回答" : `選んだ目盛り：${value}`}</span>
        <span>{high}</span>
      </div>
    </div>
  );
}

/** つまみの幅（px）。app/desk/desk.css の .study-slider::-webkit-slider-thumb と同じ値 */
const THUMB = 24;

/** NASA-TLX 素点の6項目（0〜20 の21段階）。どの項目も左＝低い（負担が小さい・うまくできた） */
const TLX_ITEMS: { key: keyof Omit<TlxRecord, "at" | "block" | "kind" | "set">; label: string; question: string; low: string; high: string }[] = [
  { key: "mental", label: "頭を使う負担", question: "考えたり、見比べたり、覚えたりする必要がどれくらいありましたか", low: "低い", high: "高い" },
  { key: "physical", label: "体を使う負担", question: "クリックやスクロールなど、体を動かす必要がどれくらいありましたか", low: "低い", high: "高い" },
  { key: "temporal", label: "時間に追われる感じ", question: "時間に追われる感じがどれくらいありましたか", low: "低い", high: "高い" },
  // 他の項目と同じ「低い ↔ 高い」で読めるよう、うまくできなかった感じの強さとして問う（パイロット1：この項目だけ左が良い向きで困惑した）。
  // 値の意味は NASA-TLX の performance と同じ（0＝うまくできた、20＝うまくできなかった）
  { key: "performance", label: "うまくいかなかった感じ", question: "うまくできなかったと感じる度合いはどれくらいですか", low: "低い（うまくできた）", high: "高い（うまくできなかった）" },
  { key: "effort", label: "がんばり", question: "そのできばえのために、どれくらいがんばる必要がありましたか", low: "低い", high: "高い" },
  { key: "frustration", label: "いらいら・不安", question: "いらいらしたり、不安になったりしましたか", low: "低い", high: "高い" },
];

const KIND_LABEL: Record<LearnKind, string> = { game: "ゲーム", material: "資料を読む学習" };

/** 学習ブロック直後の負荷の評定 */
export function TlxForm({ kind, onSubmit }: { kind: LearnKind; onSubmit: (v: Omit<TlxRecord, "at" | "block" | "kind" | "set">) => void }) {
  const [values, setValues] = useState<Partial<Record<(typeof TLX_ITEMS)[number]["key"], number>>>({});
  const complete = TLX_ITEMS.every((it) => values[it.key] !== undefined);
  return (
    <Screen>
      <div className="w-full max-w-3xl rounded-2xl bg-gray-900 p-6 text-gray-100 shadow-xl">
        <h1 className="text-xl font-bold">いま終えた「{KIND_LABEL[kind]}」について</h1>
        <p className="mt-1 text-sm text-gray-400">それぞれ、当てはまる位置までつまみを動かすか、線の上をクリックしてください（約30秒）。</p>
        <div className="mt-4 space-y-4">
          {TLX_ITEMS.map((it) => (
            <div key={it.key}>
              <p className="text-[15px]">
                <span className="font-bold">{it.label}</span>
                <span className="text-gray-400">　{it.question}</span>
              </p>
              <div className="mt-1">
                <SliderScale
                  label={it.label}
                  min={0}
                  max={20}
                  value={values[it.key] ?? null}
                  onChange={(v) => setValues((o) => ({ ...o, [it.key]: v }))}
                  low={it.low}
                  high={it.high}
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 text-right">
          <button type="button" disabled={!complete} onClick={() => onSubmit(values as Required<typeof values>)} className={primary}>
            次へ →
          </button>
        </div>
      </div>
    </Screen>
  );
}

const LIKERT_MARKS = ["まったく\nそう思わない", "あまり\nそう思わない", "どちらとも\nいえない", "やや\nそう思う", "とても\nそう思う"];

function Likert({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number) => void }) {
  return (
    <div>
      <p className="mb-1 text-[15px]">{label}</p>
      <SliderScale label={label} min={1} max={5} value={value} onChange={onChange} marks={LIKERT_MARKS} />
    </div>
  );
}

/** 最後のアンケート（約1分）：方法ごとの楽しさ・分かった感、どちらで学びたいか、自由記述（任意） */
export function SurveyForm({ onSubmit }: { onSubmit: (s: Omit<Study2Survey, "at">) => void }) {
  const [v, setV] = useState<{ gameEnjoy: number | null; gameUnderstand: number | null; materialEnjoy: number | null; materialUnderstand: number | null }>({
    gameEnjoy: null,
    gameUnderstand: null,
    materialEnjoy: null,
    materialUnderstand: null,
  });
  const [preference, setPreference] = useState<Study2Survey["preference"] | null>(null);
  const [comment, setComment] = useState("");
  const complete = Object.values(v).every((x) => x !== null) && preference !== null;
  return (
    <Screen>
      <div className="w-full max-w-3xl rounded-2xl bg-gray-900 p-6 text-gray-100 shadow-xl">
        <h1 className="text-xl font-bold">アンケート</h1>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <section className="space-y-3">
            <h2 className="font-bold text-amber-300">ゲームで学んだとき</h2>
            <Likert label="楽しかった" value={v.gameEnjoy} onChange={(x) => setV((o) => ({ ...o, gameEnjoy: x }))} />
            <Likert label="見分け方が分かったと思う" value={v.gameUnderstand} onChange={(x) => setV((o) => ({ ...o, gameUnderstand: x }))} />
          </section>
          <section className="space-y-3">
            <h2 className="font-bold text-amber-300">資料を読んで学んだとき</h2>
            <Likert label="楽しかった" value={v.materialEnjoy} onChange={(x) => setV((o) => ({ ...o, materialEnjoy: x }))} />
            <Likert label="見分け方が分かったと思う" value={v.materialUnderstand} onChange={(x) => setV((o) => ({ ...o, materialUnderstand: x }))} />
          </section>
        </div>
        <p className="mt-5 text-[15px]">また学ぶなら、どちらの方法がよいですか</p>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {(
            [
              ["game", "ゲーム"],
              ["material", "資料を読む"],
              ["either", "どちらでもよい"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPreference(key)}
              className={`min-h-11 rounded-lg ${preference === key ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-300 hover:bg-gray-700"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="mt-5 block text-[15px]">
          感想があればどうぞ（任意）
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={500} className="mt-1 w-full rounded-lg bg-gray-800 p-2 text-gray-100" />
        </label>
        <div className="mt-5 text-right">
          <button
            type="button"
            disabled={!complete}
            onClick={() =>
              onSubmit({
                gameEnjoy: v.gameEnjoy!,
                gameUnderstand: v.gameUnderstand!,
                materialEnjoy: v.materialEnjoy!,
                materialUnderstand: v.materialUnderstand!,
                preference: preference!,
                comment: comment.trim(),
              })
            }
            className={primary}
          >
            送信する →
          </button>
        </div>
      </div>
    </Screen>
  );
}

/** 終了（研修修了）：参加者コードと遅延テストの案内。答え合わせはここでは出さない（遅延テストの後に出す） */
export function DoneScreen({ code, delayedUrl, playStyle }: { code: string; delayedUrl: string; playStyle: PlayStyleResult | null }) {
  const status = useStudy2SaveStatus();
  const sent = status.pending === 0 && status.lastSyncedAt !== null;
  return (
    <Screen>
      <article className={`${paper} text-center`}>
        <PaperHeader kicker="おつかれさまでした" title={DONE_FRAME.title} />
        <div className="text-left">
          <StoryNote line={DONE_FRAME.line} />
        </div>
        {playStyle && <PlayStyleCard result={playStyle} />}
        <p className="mt-4 text-[15px]">あなたの参加者コード</p>
        <p className="mt-1 font-mono text-5xl font-bold tracking-[0.3em] text-[var(--desk-red-dark)]">{code}</p>
        <p className="mt-3 text-[15px]">このコードを記録用紙に書いてください。1週間後のふりかえりテストで使います。</p>
        <p className="mt-4 rounded-sm bg-[var(--desk-paper-shade)] p-3 text-[15px]">
          1週間後のふりかえりテスト：<span className="font-mono break-all">{delayedUrl}</span>
          <br />
          今日のテストの答えと解説は、ふりかえりテストの後にまとめて表示します。
        </p>
        <p className={`mt-4 text-sm ${sent ? "text-green-700" : status.lastError ? "text-red-700" : "text-[var(--desk-slate)]"}`}>
          {sent ? "● 回答の送信が完了しました" : status.lastError ? "● 送信に失敗しました。実験者に声をかけてください" : "● 回答を送信しています…"}
        </p>
      </article>
    </Screen>
  );
}

/**
 * 研修修了のタイプ診断（ゲームでの調べ方）。1週間後のふりかえりテストに影響しないよう、正誤・点数は出さない。
 * 判定は lib/research2/playStyle.ts（照合の数・判定までの時間・確信度の付け方だけ）
 */
function PlayStyleCard({ result }: { result: PlayStyleResult }) {
  const style = PLAY_STYLES[result.id];
  return (
    <section className="mt-4 rounded-sm border-2 border-[var(--desk-ink)] bg-white/70 p-3 text-left">
      <p className="font-pixel text-[13px] font-bold tracking-widest text-[var(--desk-slate)]">あなたの研修スタイル（ゲームでの調べ方）</p>
      <p className="font-pixel mt-1 text-2xl font-bold">{style.name}</p>
      <p className="mt-1 text-[15px] leading-relaxed">
        {style.desc}
        {result.sure ? "判定には、自信を持って丸を付けていました。" : "確信度は、控えめに付けていました。"}
      </p>
      <p className="mt-1 text-[13px] text-[var(--desk-slate)]">
        1件あたりの照合 {result.avgComparisons} 回 ／ 判定までの時間 約{Math.round(result.medianRtMs / 1000)}秒 ／ 確信度の平均 {result.meanConfidence}
      </p>
      <p className="mt-1 text-[13px] text-[var(--desk-slate)]">正解・不正解はここでは出しません（1週間後のふりかえりテストのあとで答え合わせをします）。</p>
    </section>
  );
}
