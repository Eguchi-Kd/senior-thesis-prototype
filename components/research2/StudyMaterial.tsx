"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RULES, scenarioForCase } from "@/lib/desk/days";
import { notifFieldLabel } from "@/lib/desk/fieldRef";
import { getPersona } from "@/lib/desk/personas";
import { toCase } from "@/lib/desk/scenarioAdapter";
import { INTRO_STUDY } from "@/lib/desk/story";
import type { Case, CaseNotification } from "@/lib/desk/types";
import { SETS, type SetId } from "@/lib/research2/design";
import type { MaterialView } from "@/store/study2Store";

interface Props {
  set: SetId;
  onStart: () => void;
  onView: (v: MaterialView) => void;
  onDone: () => void;
}

/**
 * 研究2の資料条件（docs/研究2_テスト組み込み計画_試行版.md §2.4）。
 * ゲームと同じ文面を「読む」：1ページ目＝窓口の仕事の説明と確認ルール3つ、2ページ目以降＝事例ごとの証拠と解説。
 * 文面はシナリオ・物語のデータから直接表示する（書き写さない）。照合の操作はない。各ページの表示時間を記録する。
 */
export function StudyMaterial({ set, onStart, onView, onDone }: Props) {
  const cases = useMemo(() => SETS[set].scenarios.map((id) => toCase(scenarioForCase(id))), [set]);
  const [page, setPage] = useState(0);
  const enteredRef = useRef(Date.now());
  const pages = cases.length + 1;

  useEffect(() => {
    onStart();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 初回だけ（再読み込み時は開始時刻を保つ）
  }, []);

  // ページを離れたときに、そのページの表示時間を記録する
  const leave = (to: number | null) => {
    const now = Date.now();
    onView({ page, scenarioId: page === 0 ? null : cases[page - 1].scenarioId, enteredAt: enteredRef.current, viewMs: now - enteredRef.current });
    enteredRef.current = now;
    if (to === null) onDone();
    else {
      setPage(to);
      window.scrollTo(0, 0);
    }
  };

  return (
    // data-scroll-page：「下にスクロール」の合図を、ページごとに一度いちばん下まで見たら出さないための目印（components/ui/ScrollHint.tsx）
    <main className="min-h-dvh bg-[#e9e4d6] px-4 py-6 text-gray-900" data-scroll-page={`material-${set}-${page}`}>
      <div className="mx-auto max-w-3xl">
        <p className="mb-2 text-center text-sm text-gray-600">
          スマホ相談窓口　研修資料（{page + 1} / {pages} ページ）
        </p>
        {page === 0 ? <IntroPage /> : <CasePage c={cases[page - 1]} index={page} />}
        <div className="mt-5 flex justify-between gap-3">
          <button
            type="button"
            disabled={page === 0}
            onClick={() => leave(page - 1)}
            className="min-h-11 rounded-lg border border-gray-400 px-5 text-base disabled:opacity-30"
          >
            ← 前のページ
          </button>
          <button type="button" onClick={() => leave(page + 1 < pages ? page + 1 : null)} className="min-h-11 rounded-lg bg-[#2f4a7a] px-6 text-base font-bold text-white">
            {page + 1 < pages ? "次のページ →" : "読み終えた →"}
          </button>
        </div>
      </div>
    </main>
  );
}

// ゲームの研究モードの導入（主任の3コマ）と確認ルール3つ。同じデータをそのまま表示する
function IntroPage() {
  return (
    <article className="rounded-xl bg-white p-5 shadow">
      <h1 className="text-2xl font-bold">窓口の仕事</h1>
      <div className="mt-3 space-y-2 text-[17px] leading-relaxed">
        {INTRO_STUDY.map((l, i) => (
          <p key={i}>{l.text}</p>
        ))}
      </div>
      <h2 className="mt-5 border-t pt-3 text-xl font-bold">確認ルール</h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-6 text-[17px] leading-relaxed">
        {RULES.map((r) => (
          <li key={r.id}>{r.text}</li>
        ))}
      </ol>
      <p className="mt-4 text-[15px] text-gray-600">次のページから、窓口に届いた相談の事例と、その答えと解説を読みます。</p>
    </article>
  );
}

function CasePage({ c, index }: { c: Case; index: number }) {
  const persona = getPersona(c.scenarioId);
  const target = c.notifications.find((n) => n.isTarget);
  const others = c.notifications.filter((n) => !n.isTarget);
  return (
    <article className="rounded-xl bg-white p-5 shadow">
      <h1 className="text-2xl font-bold">事例 {index}</h1>
      <p className="mt-2 text-[17px] leading-relaxed">
        <span className="font-bold">{persona.name}</span>
        <span className="text-gray-500">（{persona.role}）</span>：「{persona.intro}」
      </p>

      <section className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <h2 className="mb-1 text-base font-bold text-emerald-800">相談者の資料</h2>
          <div className="space-y-2">
            {c.documents.map((d) => (
              <div key={d.docId} className="rounded-lg border border-gray-300 bg-[#faf7ee] p-3">
                <p className="text-sm font-bold text-gray-600">{d.label}</p>
                {d.lines.map((l) => (
                  <p key={l.line} className="whitespace-pre-wrap text-[15px] leading-snug">
                    {l.text}
                  </p>
                ))}
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="mb-1 text-base font-bold text-blue-800">相談者のスマホ</h2>
          {target && <Notification n={target} highlight />}
          {others.length > 0 && <p className="mt-3 text-sm text-gray-600">そのほかの通知</p>}
          <div className="mt-1 space-y-2">
            {others.map((n) => (
              <Notification key={n.index} n={n} />
            ))}
          </div>
        </div>
      </section>

      <section className="mt-5 rounded-lg border-2 border-[#2f4a7a] p-4">
        <p className="text-lg font-bold">
          答え：
          <span className={c.isFraud ? "text-red-700" : "text-green-700"}>{c.isFraud ? "詐欺の疑い（止める）" : "問題なし（通す）"}</span>
        </p>
        {c.keyPoints && (
          <dl className="mt-2 space-y-1.5 text-[16px] leading-relaxed">
            <div>
              <dt className="inline font-bold">今回の根拠：</dt>
              <dd className="inline">{c.keyPoints.basis}</dd>
            </div>
            <div>
              <dt className="inline font-bold">見比べた情報：</dt>
              <dd className="inline">{c.keyPoints.compared}</dd>
            </div>
            <div>
              <dt className="inline font-bold">次に取る行動：</dt>
              <dd className="inline">{c.keyPoints.action}</dd>
            </div>
          </dl>
        )}
        <h3 className="mt-3 font-bold">解説</h3>
        <p className="mt-1 text-[16px] leading-relaxed">{c.explanation}</p>
        <h3 className="mt-3 font-bold">覚えておくこと</h3>
        <p className="mt-1 text-[16px] leading-relaxed">{c.learningPoint}</p>
      </section>
    </article>
  );
}

function Notification({ n, highlight = false }: { n: CaseNotification; highlight?: boolean }) {
  return (
    <div className={`rounded-lg p-3 text-[15px] leading-snug ${highlight ? "border-2 border-amber-500 bg-amber-50" : "border border-gray-300 bg-gray-50"}`}>
      {highlight && <p className="mb-1 text-sm font-bold text-amber-700">★ 相談された通知</p>}
      <p>
        <span className="text-gray-500">{notifFieldLabel("sender")}　</span>
        {n.sender}
      </p>
      {n.senderAddress && (
        <p className="break-all">
          <span className="text-gray-500">{notifFieldLabel("senderAddress")}　</span>
          <span className="font-mono">{n.senderAddress}</span>
        </p>
      )}
      <p className="mt-0.5">{n.body}</p>
      {n.url && (
        <p className="break-all">
          <span className="text-gray-500">{notifFieldLabel("url", n.urlKind)}　</span>
          <span className="font-mono text-blue-700">{n.url}</span>
        </p>
      )}
      <p className="text-gray-500">
        {notifFieldLabel("timestamp")}　{n.timestamp}
      </p>
    </div>
  );
}
