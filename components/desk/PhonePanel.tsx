"use client";

import { ScrollPanel } from "@/components/ui/ScrollHint";
import type { Case, CaseNotification, FieldRef, NotifField } from "@/lib/desk/types";
import { notifFieldLabel } from "@/lib/desk/fieldRef";
import { sameRef } from "@/lib/desk/keyPairs";
import { FieldItem } from "./FieldItem";

interface Props {
  caseData: Case;
  selected: FieldRef[];
  onTap: (ref: FieldRef) => void;
  scrollHint?: boolean;
}

const TYPE_LABEL: Record<CaseNotification["type"], string> = {
  sms: "SMS",
  email: "メール",
  app: "アプリ",
  system: "画面",
  alert: "警告",
};

/** 通知1件の中で表示する項目（値が無いものは出さない）。順番は研究1の表示と同じ */
function fieldsOf(n: CaseNotification): NotifField[] {
  const fields: NotifField[] = ["sender"];
  if (n.senderAddress !== undefined) fields.push("senderAddress");
  fields.push("body");
  if (n.url !== undefined) fields.push("url");
  fields.push("timestamp");
  return fields;
}

function NotificationCard({
  n,
  selected,
  onTap,
}: {
  n: CaseNotification;
  selected: FieldRef[];
  onTap: (ref: FieldRef) => void;
}) {
  const orderOf = (ref: FieldRef) => selected.findIndex((r) => sameRef(r, ref));
  return (
    <article
      className={`rounded-lg p-1.5 ${n.isTarget ? "bg-[#e9e4d6]" : "bg-[#d9d2bf]/70"}`}
      aria-label={n.isTarget ? "相談された通知" : "そのほかの通知"}
    >
      <p className="font-pixel mb-1 px-1 text-[13px] font-bold text-[var(--desk-slate)]">
        {n.isTarget ? "★ 相談された通知" : "そのほかの通知"}　<span className="font-normal">{TYPE_LABEL[n.type]}</span>
      </p>
      <div className="flex flex-col gap-1">
        {fieldsOf(n).map((field) => {
          const ref: FieldRef = { side: "notif", notifIndex: n.index, field };
          return (
            <FieldItem
              key={field}
              fieldRef={ref}
              label={notifFieldLabel(field, n.urlKind)}
              text={n[field] ?? ""}
              order={orderOf(ref)}
              onTap={onTap}
              muted={!n.isTarget}
            />
          );
        })}
      </div>
    </article>
  );
}

// 右ペイン：相談者のスマホ。相談された通知を上に大きく、そのほかの通知（ダミー）を下に小さく並べる
export function PhonePanel({ caseData, selected, onTap, scrollHint = true }: Props) {
  const target = caseData.notifications[caseData.targetIndex];
  const others = caseData.notifications.filter((n) => !n.isTarget);
  return (
    <section className="flex min-h-0 flex-col" aria-label="相談者のスマホ">
      <div className="font-pixel px-2 pb-1 text-base font-bold text-[var(--desk-paper)]">相談者のスマホ</div>
      <div className="min-h-0 flex-1 rounded-2xl border-4 border-[var(--desk-ink)] bg-[#2b2a33] p-1.5">
        <ScrollPanel hint={scrollHint} fade="from-[#2b2a33]" className="h-full rounded-xl">
          <div className="flex flex-col gap-2">
            <NotificationCard n={target} selected={selected} onTap={onTap} />
            {others.map((n) => (
              <NotificationCard key={n.index} n={n} selected={selected} onTap={onTap} />
            ))}
          </div>
        </ScrollPanel>
      </div>
    </section>
  );
}
