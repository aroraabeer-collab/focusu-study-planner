import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel, PixelInput, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore, type Boss } from "@/lib/store";
import { generateBossPlan } from "@/lib/ai.functions";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

export const Route = createFileRoute("/boss")({
  head: () => ({
    meta: [
      { title: "Boss Arena — Exam Battles | FocusU" },
      { name: "description", content: "Turn every exam into a boss fight. Strike its weak points by mastering each topic." },
      { property: "og:title", content: "Boss Arena — FocusU" },
      { property: "og:description", content: "Defeat the exam before it defeats you." },
    ],
  }),
  component: () => (
    <AppShell>
      <BossArena />
    </AppShell>
  ),
});

function daysUntil(dateStr: string) {
  const today = new Date(new Date().toISOString().slice(0, 10)).getTime();
  const target = new Date(dateStr).getTime();
  return Math.round((target - today) / 86400000);
}

function BossArena() {
  const hydrated = useHydrated();
  const bosses = useStore((s) => s.bosses);
  if (!hydrated) return null;

  const active = bosses.filter((b) => !b.defeatedAt);
  const slain = bosses.filter((b) => b.defeatedAt);

  return (
    <>
      <PixelPanel title="BOSS ARENA">
        <p className="text-white/70">
          Every exam is a boss. Master a topic to strike a weak point — clear them all before exam day to win.
        </p>
      </PixelPanel>

      <SummonBoss />

      {active.length === 0 && (
        <PixelPanel>
          <p className="text-white/50 italic">No bosses looming. Summon one above to begin the battle.</p>
        </PixelPanel>
      )}

      {active.map((b) => (
        <BossCard key={b.id} boss={b} />
      ))}

      {slain.length > 0 && (
        <PixelPanel title="HALL OF SLAIN BOSSES">
          <ul className="space-y-2">
            {slain.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 bg-black/30 p-3 shadow-[0_0_0_2px_var(--rpg-outline)]">
                <span>
                  <span className="text-rpg-xp">☠ {b.bossName}</span>
                  <span className="text-white/50 text-sm"> — {b.examName} vanquished</span>
                </span>
                <PixelBtn size="sm" variant="ghost" onClick={() => actions.deleteBoss(b.id)}>
                  CLEAR
                </PixelBtn>
              </li>
            ))}
          </ul>
        </PixelPanel>
      )}
    </>
  );
}

function SummonBoss() {
  const subjects = useStore((s) => s.subjects);
  const [open, setOpen] = useState(false);
  const [examName, setExamName] = useState("");
  const [subjectId, setSubjectId] = useState<string>(subjects[0]?.id ?? "");
  const [examDate, setExamDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const call = useServerFn(generateBossPlan);

  async function summon() {
    if (!examName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const sub = subjects.find((s) => s.id === subjectId);
      const r = await call({
        data: {
          examName: examName.trim(),
          subject: sub?.name,
          material: sub?.notes,
          daysUntil: Math.max(0, daysUntil(examDate)),
        },
      });
      actions.addBoss({
        examName: examName.trim(),
        subjectId: subjectId || null,
        examDate,
        bossName: r.bossName,
        battleCry: r.battleCry,
        strategy: r.strategy,
        topics: r.topics,
      });
      setExamName("");
      setOpen(false);
    } catch {
      setError("The arena gates jammed. Try summoning again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div>
        <PixelBtn variant="danger" onClick={() => setOpen(true)}>
          ⚔ SUMMON EXAM BOSS
        </PixelBtn>
      </div>
    );
  }

  return (
    <PixelPanel title="SUMMON A BOSS">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-xs font-pixel mb-2">EXAM NAME</label>
          <PixelInput value={examName} onChange={(e) => setExamName(e.target.value)} placeholder="e.g. Biology Final" />
        </div>
        <div>
          <label className="block text-xs font-pixel mb-2">SUBJECT</label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full bg-black/40 border-2 border-rpg-border/30 p-3 font-mono"
          >
            <option value="">— none —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs font-pixel mb-2">EXAM DATE</label>
          <input
            type="date"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            className="w-full bg-black/40 border-2 border-rpg-border/30 p-3 font-mono"
          />
        </div>
      </div>
      {error && <p className="mt-3 text-sm text-rpg-health">{error}</p>}
      <div className="mt-4 flex gap-3">
        <PixelBtn variant="danger" onClick={summon} disabled={busy || !examName.trim()}>
          {busy ? "SUMMONING..." : "⚔ SUMMON"}
        </PixelBtn>
        <PixelBtn variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
          CANCEL
        </PixelBtn>
      </div>
      <p className="mt-3 text-xs text-white/40">
        The game master reads your subject notes to forge the boss's weak points.
      </p>
    </PixelPanel>
  );
}

function BossCard({ boss }: { boss: Boss }) {
  const subject = useStore((s) => s.subjects.find((x) => x.id === boss.subjectId));
  const cleared = boss.topics.filter((t) => t.cleared).length;
  const total = boss.topics.length;
  const hpPct = total ? ((total - cleared) / total) * 100 : 100;
  const days = daysUntil(boss.examDate);
  const dead = cleared === total;

  return (
    <PixelPanel>
      <div className="flex items-start gap-4 mb-4">
        <div className={"text-6xl md:text-7xl " + (dead ? "grayscale opacity-40" : "animate-float")}>
          {dead ? "💀" : "👹"}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-pixel text-xs md:text-sm text-rpg-health">{boss.bossName}</h3>
            {subject && <Badge tone="accent">{subject.icon} {subject.name}</Badge>}
          </div>
          <p className="text-sm text-white/60 mt-1">{boss.examName}</p>
          <p className="text-sm italic text-rpg-accent/80 mt-2">“{boss.battleCry}”</p>
        </div>
        <div className="text-right shrink-0">
          <div className={"font-pixel text-[10px] " + (days < 0 ? "text-white/40" : days <= 2 ? "text-rpg-health" : "text-rpg-mana")}>
            {days < 0 ? "PASSED" : days === 0 ? "TODAY!" : `${days} DAY${days === 1 ? "" : "S"}`}
          </div>
          <div className="text-[9px] text-white/40 mt-1">until exam</div>
        </div>
      </div>

      {/* Boss HP bar */}
      <div className="mb-1 flex justify-between items-center">
        <span className="font-pixel text-[9px] text-white/50">BOSS HP</span>
        <span className="font-pixel text-[9px] text-white/50">{total - cleared}/{total}</span>
      </div>
      <div className="h-6 rpg-panel relative overflow-hidden mb-4">
        <div
          className="absolute inset-y-0 left-0 transition-all duration-500"
          style={{
            width: `${hpPct}%`,
            background: "linear-gradient(90deg,#ff6b6b,#ff9d5c)",
            boxShadow: "inset 0 -3px 0 rgba(0,0,0,0.25), inset 0 2px 0 rgba(255,255,255,0.25)",
          }}
        />
        <div className="absolute inset-0 hud-segments" />
      </div>

      {dead ? (
        <div className="bg-rpg-xp/10 p-4 text-center shadow-[0_0_0_2px_var(--rpg-outline)]">
          <p className="font-pixel text-xs text-rpg-xp">VICTORY! +200 XP · +100 GOLD</p>
          <p className="text-sm text-white/60 mt-2">You conquered {boss.examName}. Go ace it, hero.</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-white/60 mb-3">
            ▸ Strategy: <span className="text-white/80">{boss.strategy}</span>
          </p>
          <p className="font-pixel text-[9px] text-white/50 mb-2">WEAK POINTS — master a topic to strike (+40 XP)</p>
          <ul className="space-y-2">
            {boss.topics.map((t) => (
              <li
                key={t.id}
                className={
                  "flex items-start gap-3 p-3 shadow-[0_0_0_2px_var(--rpg-outline)] " +
                  (t.cleared ? "bg-rpg-xp/10" : "bg-black/30")
                }
              >
                <button
                  aria-label={t.cleared ? "Undo strike" : "Strike weak point"}
                  onClick={() => actions.strikeBossTopic(boss.id, t.id)}
                  className={
                    "size-6 shrink-0 mt-0.5 shadow-[0_0_0_2px_var(--rpg-outline)] " +
                    (t.cleared ? "bg-rpg-xp" : "bg-black/40 hover:bg-rpg-health/40")
                  }
                >
                  {t.cleared ? "⚔" : ""}
                </button>
                <div className="min-w-0">
                  <p className={t.cleared ? "line-through text-white/40" : ""}>{t.name}</p>
                  <p className="text-xs text-white/40 mt-0.5">{t.tip}</p>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-4 flex justify-end">
        <PixelBtn size="sm" variant="ghost" onClick={() => { if (confirm(`Flee from ${boss.bossName}?`)) actions.deleteBoss(boss.id); }}>
          {dead ? "DISMISS" : "FLEE"}
        </PixelBtn>
      </div>
    </PixelPanel>
  );
}
