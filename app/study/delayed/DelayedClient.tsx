"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import { RatingQuizRunner, type RatingQuizResult } from "@/components/ui/RatingQuizRunner";
import { Screen, TestIntro } from "@/components/research2/StudySteps";
import { buildTestItems, parseParticipantCode, twinSideFor } from "@/lib/research2/assignment";
import { conditionForTactic, type Group } from "@/lib/research2/design";
import { STUDY2_TEMPLATES } from "@/lib/research2/items";
import { saveDelayed } from "@/lib/research2/logger";
import { TEST_FRAME } from "@/lib/research2/story";
import { RATING_LABELS, type ClueField, type RatingTestItem } from "@/lib/research2/testItems";
import type { Tactic } from "@/lib/research2/types";
import { STUDY2_CONTENT_VERSION, STUDY2_SCHEMA_VERSION } from "@/lib/research2/version";
import type { Study2Answer } from "@/store/study2Store";

// 研究2の遅延テスト（docs/研究2_テスト組み込み計画_試行版.md §2.2・#11）。
// 参加者コードから双子の割付と学習条件を計算し直し、事前と同じ表層を別の順で出題する。終わったら答え合わせを全問表示する。
// 1回の受験ごとに study2Delayed/<コード>_<受験ID> に保存する（同じコードで2回受けても上書きしない）。

type Step = "code" | "intro" | "test" | "review";

interface DelayedState {
  attemptId: string;
  code: string;
  group: Group | null;
  step: Step;
  startedAt: number;
  answers: Study2Answer[];
  /** 最初の送信がサーバーに届いたか（firstSavedAt を付けるのは届くまで） */
  firstSaved: boolean;
  setCode: (code: string, group: Group) => void;
  setStep: (step: Step) => void;
  addAnswer: (a: Study2Answer) => void;
}

const fresh = () => ({
  attemptId: `delayed_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
  code: "",
  group: null as Group | null,
  step: "code" as Step,
  startedAt: Date.now(),
  answers: [] as Study2Answer[],
  firstSaved: false,
});

// 保存領域が使えなくても止めない（study2Store と同じ方針）
const safeSessionStorage: StateStorage = {
  getItem: (k) => {
    try {
      return sessionStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k, v) => {
    try {
      sessionStorage.setItem(k, v);
    } catch {
      /* 保存できなくても続行 */
    }
  },
  removeItem: (k) => {
    try {
      sessionStorage.removeItem(k);
    } catch {
      /* 同上 */
    }
  },
};

const useDelayedStore = create<DelayedState>()(
  persist(
    (set, get) => ({
      ...fresh(),
      setCode: (code, group) => set({ code, group, step: "intro", startedAt: Date.now() }),
      setStep: (step) => set({ step }),
      addAnswer: (a) => set({ answers: [...get().answers, a] }),
    }),
    {
      name: "scamDetective.study2Delayed",
      storage: createJSONStorage(() => safeSessionStorage),
    },
  ),
);

function save(completed: boolean) {
  const s = useDelayedStore.getState();
  if (!s.code) return;
  void saveDelayed(
    `${s.code}_${s.attemptId}`,
    {
      attemptId: s.attemptId,
      participantCode: s.code,
      group: s.group,
      contentVersion: STUDY2_CONTENT_VERSION,
      schemaVersion: STUDY2_SCHEMA_VERSION,
      startedAt: s.startedAt,
      device: {
        userAgent: navigator.userAgent,
        viewportW: window.innerWidth,
        viewportH: window.innerHeight,
      },
      answers: s.answers,
      completed,
    },
    !s.firstSaved,
  ).then((ok) => {
    if (ok) useDelayedStore.setState({ firstSaved: true });
  });
}

export default function DelayedClient() {
  const s = useDelayedStore();
  const items = useMemo(() => (s.code ? buildTestItems(s.code, "delayed") : []), [s.code]);

  const onAnswer = useCallback((r: RatingQuizResult) => {
    const st = useDelayedStore.getState();
    if (st.group === null) return;
    st.addAnswer({
      ...r,
      phase: "delayed",
      condition: conditionForTactic(st.group, r.tactic as Tactic),
      twinSide: twinSideFor(st.code, r.twinId, "delayed"),
      answeredAt: Date.now(),
    });
    save(false);
  }, []);
  // テスト画面は完了を2回知らせることがあるので、1回目だけ処理する
  const onComplete = useCallback(() => {
    if (useDelayedStore.getState().step !== "test") return;
    useDelayedStore.getState().setStep("review");
    save(true);
  }, []);
  const onStart = useCallback(() => useDelayedStore.getState().setStep("test"), []);

  switch (s.step) {
    case "code":
      return <CodeForm onSubmit={s.setCode} />;
    case "intro":
      return <TestIntro phase="delayed" withPractice onStart={onStart} />;
    case "test":
      return <RatingQuizRunner items={items} startIndex={s.answers.length} headerLabel={TEST_FRAME.delayed.title}
          theme="desk" onSubmitOne={onAnswer} onComplete={onComplete} />;
    case "review":
      return <Review items={items} answers={s.answers} />;
  }
}

function CodeForm({ onSubmit }: { onSubmit: (code: string, group: Group) => void }) {
  const [text, setText] = useState("");
  const [error, setError] = useState(false);
  const submit = () => {
    const parsed = parseParticipantCode(text);
    if (!parsed) {
      setError(true);
      return;
    }
    onSubmit(parsed.code, parsed.group);
  };
  return (
    <Screen>
      <article className="desk-paper w-full max-w-md bg-[#ece6d2] p-6 text-[var(--desk-ink)]">
        <p className="font-pixel text-center text-[13px] tracking-[0.3em] text-[var(--desk-slate)]">スマホ相談窓口　新人研修</p>
        <h1 className="font-pixel text-center text-3xl font-bold tracking-widest">{TEST_FRAME.delayed.title}</h1>
        <p className="mt-3">1週間前に受け取った参加者コード（6文字）を入力してください。</p>
        <input
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setError(false);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          maxLength={8}
          autoFocus
          className="mt-4 w-full rounded-sm border-2 border-[var(--desk-ink)] bg-white p-3 text-center font-mono text-3xl tracking-[0.3em] uppercase"
          aria-label="参加者コード"
        />
        {error && <p className="mt-2 text-sm text-red-700">コードが正しくありません。記録用紙のコードを確かめてください。</p>}
        <div className="mt-5 text-right">
          <button
            type="button"
            onClick={submit}
            className="font-pixel min-h-12 rounded-sm border-4 border-[var(--desk-ink)] bg-[var(--desk-yellow)] px-6 text-lg font-bold text-[var(--desk-ink)]"
          >
            次へ →
          </button>
        </div>
      </article>
    </Screen>
  );
}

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

/** 答え合わせ：全問の正解・自分の答え・決め手・見分け方 */
function Review({ items, answers }: { items: RatingTestItem[]; answers: Study2Answer[] }) {
  const ruleOf = useMemo(() => new Map(STUDY2_TEMPLATES.map((t) => [t.twinId, t.rule])), []);
  const correctCount = answers.filter((a) => a.correct).length;
  // 戻り値を返さない（scrollTo の戻り値が後片付けの関数として扱われ、画面が落ちるため）
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  return (
    <main className="desk-surface min-h-dvh px-4 py-8 text-[var(--desk-paper)]">
      <div className="mx-auto max-w-3xl">
        <p className="font-pixel text-[13px] tracking-[0.3em] text-[var(--desk-paper-shade)]">スマホ相談窓口　新人研修</p>
        <h1 className="font-pixel text-3xl font-bold tracking-widest">答え合わせ</h1>
        <p className="mt-2">
          今回のテストは {items.length} 問中 {correctCount} 問が正解でした。研究はこれで終わりです。最後に、全問の答えと見分け方を確認してください。
        </p>
        <ol className="mt-5 space-y-4">
          {items.map((item, i) => {
            const a = answers.find((x) => x.questionId === item.id);
            return (
              <li key={item.id} className="rounded-xl bg-white p-4 text-gray-900">
                <p className="text-sm text-gray-500">問 {i + 1}</p>
                <ul className="mt-1 text-[15px] leading-snug">
                  {item.docLines.map((l, j) => (
                    <li key={j}>・{l}</li>
                  ))}
                </ul>
                <div className="mt-2 rounded-lg bg-gray-100 p-2 text-[15px] leading-snug">
                  <p>
                    <span className="text-gray-500">送信元　</span>
                    {item.notification.sender}
                  </p>
                  <p>{item.notification.body}</p>
                  {item.notification.url && <p className="font-mono break-all text-blue-700">{item.notification.url}</p>}
                  <p className="text-gray-500">受信　{item.notification.time}</p>
                </div>
                <p className="mt-2 font-bold">
                  答え：
                  <span className={item.isFraud ? "text-red-700" : "text-green-700"}>{item.isFraud ? "詐欺" : "正常"}</span>
                  {a && (
                    <span className={`ml-3 text-sm ${a.correct ? "text-green-700" : "text-red-700"}`}>
                      あなたの答え：
                      {RATING_LABELS.find((r) => r.value === a.rating)?.label.replace(/\n/g, "")}（{a.correct ? "正解" : "不正解"}）
                    </span>
                  )}
                </p>
                <p className="mt-1 text-[15px]">
                  決め手：
                  {item.clueAnswer.map((c) => clueText(item, c)).join("／")}
                </p>
                <p className="mt-1 text-[15px] text-gray-700">見分け方：{ruleOf.get(item.twinId)}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
