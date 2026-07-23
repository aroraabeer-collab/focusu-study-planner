import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel, Badge } from "@/components/PixelBtn";
import { useHydrated, useStore, actions, selectors } from "@/lib/store";
import { mascotMessage, generateDailyPlan } from "@/lib/ai.functions";
import { Link } from "@tanstack/react-router";
import mascotImg from "@/assets/mascot.png";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Study Squire — Your AI Study Quest Log" },
      {
        name: "description",
        content: "A gamified pixel-retro study planner with AI daily plans, focus timer, and mascot encouragement.",
      },
      { property: "og:title", content: "Study Squire — AI Study Quest Log" },
      { property: "og:description", content: "Level up your study habits. Retro RPG UI, AI planning, focus timer." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  return (
    <AppShell>
      <Dashboard />
    </AppShell>
  );
}

function Dashboard() {
  const hydrated = useHydrated();
  const state = useStore((s) => s);
  const [mascotText, setMascotText] = useState("Welcome back, Cadet. The archives await.");
  const [mascotLoading, setMascotLoading] = useState(false);
  const [planReasoning, setPlanReasoning] = useState<string | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const callMascot = useServerFn(mascotMessage);
  const callPlan = useServerFn(generateDailyPlan);

  const weakest = hydrated ? selectors.weakestSubject(state) : undefined;
  const completedToday = hydrated ? selectors.completedToday(state) : 0;
  const openTasks = hydrated ? selectors.activeTasks(state) : [];

  // Ordered plan: use stored plan if generated today, otherwise weakest+priority sort.
  const todayStr = new Date().toISOString().slice(0, 10);
  const planFreshToday =
    state.todaysPlan && new Date(state.todaysPlan.generatedAt).toISOString().slice(0, 10) === todayStr;

  const displayedTasks = (() => {
    if (planFreshToday) {
      const map = new Map(openTasks.map((t) => [t.id, t]));
      const ordered = state.todaysPlan!.taskIds.map((id) => map.get(id)).filter(Boolean);
      const rest = openTasks.filter((t) => !state.todaysPlan!.taskIds.includes(t.id));
      return [...(ordered as typeof openTasks), ...rest];
    }
    const prio = { boss: 0, alpha: 1, normal: 2 } as const;
    return [...openTasks].sort((a, b) => {
      if (a.subjectId === weakest?.id && b.subjectId !== weakest?.id) return -1;
      if (b.subjectId === weakest?.id && a.subjectId !== weakest?.id) return 1;
      return prio[a.priority] - prio[b.priority];
    });
  })().slice(0, 5);

  useEffect(() => {
    if (!hydrated) return;
    let cancel = false;
    setMascotLoading(true);
    callMascot({
      data: {
        streak: state.streak,
        xp: state.xp,
        completedToday,
        weakestSubject: weakest?.name,
        mood: completedToday > 0 ? "won" : state.streak === 0 ? "encourage" : "greet",
      },
    })
      .then((r) => !cancel && setMascotText(r.text))
      .catch(() => {})
      .finally(() => !cancel && setMascotLoading(false));
    return () => {
      cancel = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  async function regeneratePlan() {
    setPlanLoading(true);
    try {
      const r = await callPlan({
        data: {
          subjects: state.subjects.map((s) => ({ id: s.id, name: s.name, level: s.level, weakest: s.weakest })),
          openTasks: openTasks.map((t) => ({
            id: t.id,
            title: t.title,
            subject: state.subjects.find((s) => s.id === t.subjectId)?.name ?? null,
            estimateMin: t.estimateMin,
            priority: t.priority,
          })),
          availableMinutes: 180,
        },
      });
      actions.setTodaysPlan(r.orderedTaskIds);
      setPlanReasoning(r.reasoning);
    } catch (e) {
      setPlanReasoning("The AI-Strategist could not reach the tower. Try again.");
    } finally {
      setPlanLoading(false);
    }
  }

  return (
    <>
      {/* Mascot speech */}
      <section className="flex items-start gap-4">
        <img src={mascotImg} alt="Emberling" width={72} height={72} className="size-16 pixel-border bg-zinc-900 animate-mascot-bob" />
        <div className="flex-1 bg-black/40 p-4 border-2 border-rpg-border/30 relative">
          <div className="absolute -left-3 top-6 size-4 bg-black/40 border-l-2 border-b-2 border-rpg-border/30 rotate-45" />
          <p className="text-lg">
            {mascotLoading ? "..." : mascotText}
            <span className="blink-caret ml-1">▊</span>
          </p>
        </div>
      </section>

      {/* Today's campaign */}
      <PixelPanel>
        <div className="flex items-center justify-between mb-5 border-b-2 border-white/10 pb-3">
          <h2 className="font-pixel text-xs md:text-sm">TODAY'S CAMPAIGN</h2>
          <div className="flex gap-2">
            {weakest && <Badge tone="danger">WEAK: {weakest.name.toUpperCase()}</Badge>}
            <PixelBtn size="sm" variant="accent" onClick={regeneratePlan} disabled={planLoading}>
              {planLoading ? "..." : "AI PLAN"}
            </PixelBtn>
          </div>
        </div>

        {planReasoning && (
          <div className="mb-4 text-sm text-rpg-accent/80 italic">▸ {planReasoning}</div>
        )}

        {displayedTasks.length === 0 ? (
          <div className="text-center py-10 text-white/50 text-lg">
            No open quests. Add tasks in the <Link to="/todo" className="text-rpg-accent underline">Quest Log</Link>.
          </div>
        ) : (
          <div className="space-y-3">
            {displayedTasks.map((t) => {
              const sub = state.subjects.find((s) => s.id === t.subjectId);
              return (
                <div key={t.id} className="bg-black/30 p-4 border border-white/10 flex items-center gap-4">
                  <button
                    aria-label="Complete quest"
                    onClick={() => actions.toggleTask(t.id)}
                    className={
                      "size-6 border-2 border-rpg-accent shrink-0 hover:bg-rpg-accent/30 " +
                      (t.done ? "bg-rpg-accent" : "")
                    }
                  />
                  <div className="flex-grow">
                    <p className="text-lg">{t.title}</p>
                    <div className="flex gap-3 mt-1 items-center flex-wrap">
                      {sub && (
                        <span className="text-xs text-white/60" style={{ color: sub.color }}>
                          {sub.icon} {sub.name}
                        </span>
                      )}
                      <span className="text-xs text-rpg-xp">+{t.xp} XP</span>
                      <span className="text-xs text-rpg-accent">+{Math.round(t.xp / 5)} GOLD</span>
                      <span className="text-xs text-white/40">{t.estimateMin}m</span>
                    </div>
                  </div>
                  {t.priority === "boss" && <Badge tone="danger">BOSS</Badge>}
                  {t.priority === "alpha" && <Badge tone="accent">ALPHA</Badge>}
                </div>
              );
            })}
          </div>
        )}
      </PixelPanel>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <PixelPanel title="TODAY'S HAUL">
          <div className="grid grid-cols-2 gap-4">
            <StatTile label="Quests Done" value={completedToday.toString()} tint="xp" />
            <StatTile label="Open" value={openTasks.length.toString()} tint="mana" />
            <StatTile label="XP" value={state.xp.toString()} tint="accent" />
            <StatTile label="Gold" value={state.gold.toString()} tint="gold" />
          </div>
        </PixelPanel>

        <PixelPanel title="ACTIVE BUFFS">
          <ul className="space-y-2 text-lg">
            <li className="flex justify-between">
              <span>Streak Shield</span>
              <span className="text-rpg-xp">
                {state.cheatDaysLeft > 0 ? `${state.cheatDaysLeft} day(s)` : "None"}
              </span>
            </li>
            <li className="flex justify-between">
              <span>Weakest Focus</span>
              <span className="text-rpg-xp">{weakest ? "+20% XP" : "—"}</span>
            </li>
            <li className="flex justify-between">
              <span>AI Strategist</span>
              <span className="text-rpg-xp">Online</span>
            </li>
          </ul>
          <div className="mt-4">
            <Link to="/shop">
              <PixelBtn size="sm" variant="accent">VISIT SHOP</PixelBtn>
            </Link>
          </div>
        </PixelPanel>
      </div>
    </>
  );
}

function StatTile({ label, value, tint }: { label: string; value: string; tint: "xp" | "mana" | "accent" | "gold" }) {
  const color =
    tint === "xp" ? "text-rpg-xp" : tint === "mana" ? "text-rpg-mana" : tint === "accent" ? "text-rpg-accent" : "text-rpg-gold";
  return (
    <div className="bg-black/40 p-3 border border-white/10">
      <div className="text-[9px] font-pixel text-white/50 mb-2">{label.toUpperCase()}</div>
      <div className={"font-pixel text-lg " + color}>{value}</div>
    </div>
  );
}
