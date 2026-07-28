import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel, Badge } from "@/components/PixelBtn";
import { useHydrated, useStore, actions, selectors, petSelectors, PET_STAGES, MOOD_INFO, type AppState } from "@/lib/store";
import { mascotMessage, generateDailyPlan } from "@/lib/ai.functions";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FocusU — Your AI Study Quest Log" },
      {
        name: "description",
        content: "A gamified pixel-retro study planner with AI daily plans, focus timer, and mascot encouragement.",
      },
      { property: "og:title", content: "FocusU — AI Study Quest Log" },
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
  const level = Math.floor(state.xp / 1000) + 1;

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

  const hour = new Date().getHours();
  const partOfDay = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";

  return (
    <>
      {/* Home / title hub */}
      <section className="rpg-card p-5 md:p-6 relative overflow-hidden">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <p className="font-pixel text-[9px] text-rpg-accent mb-2">GOOD {partOfDay.toUpperCase()}, HERO</p>
            <h1 className="font-pixel text-lg md:text-2xl text-white [text-shadow:2px_2px_0_var(--rpg-outline)]">
              {state.playerName}
            </h1>
            <p className="text-sm text-white/60 mt-2">
              Level {level} {state.heroClass ?? "Adventurer"} · {state.streak}🔥 streak · {state.gold} gold
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Link to="/todo">
              <PixelBtn variant="accent">▶ TODAY'S QUESTS</PixelBtn>
            </Link>
            <Link to="/focus">
              <PixelBtn variant="primary">◉ FOCUS</PixelBtn>
            </Link>
          </div>
        </div>
      </section>

      {/* Evolving companion + speech */}
      <Companion
        level={level}
        state={state}
        mascotText={mascotText}
        mascotLoading={mascotLoading}
      />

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
                      <span className="text-xs text-rpg-xp">
                        +{sub?.id === weakest?.id ? Math.round(t.xp * 1.2) : t.xp} XP
                        {sub?.id === weakest?.id && <span className="text-rpg-accent"> ★buff</span>}
                      </span>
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
              <span className="text-rpg-xp">{planFreshToday ? "Plan cast today" : "Awaiting orders"}</span>
            </li>
            {state.equippedAvatar && (
              <li className="flex justify-between">
                <span>Avatar</span>
                <span className="text-rpg-xp">
                  {state.equippedAvatar.icon} {state.equippedAvatar.name.replace("Avatar: ", "")}
                </span>
              </li>
            )}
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

function Companion({
  level,
  state,
  mascotText,
  mascotLoading,
}: {
  level: number;
  state: AppState;
  mascotText: string;
  mascotLoading: boolean;
}) {
  const stage = petSelectors.stage(level);
  const stageIdx = petSelectors.stageIndex(level);
  const nextStage = petSelectors.nextStage(level);
  const mood = petSelectors.mood(state);
  const info = MOOD_INFO[mood];

  // progress toward next evolution, measured in levels between stage thresholds
  const nextAt = nextStage?.minLevel ?? stage.minLevel;
  const prevAt = stage.minLevel;
  const evoPct = nextStage ? Math.min(100, ((level - prevAt) / Math.max(1, nextAt - prevAt)) * 100) : 100;

  const moodFx =
    mood === "happy"
      ? "animate-mascot-bob"
      : mood === "sick"
        ? "grayscale opacity-60"
        : mood === "lonely"
          ? "opacity-80"
          : "animate-float";

  return (
    <section className="rpg-card p-4 md:p-5">
      <div className="flex items-start gap-4">
        {/* Pet sprite */}
        <div className="shrink-0 text-center">
          <div
            className={"text-6xl md:text-7xl leading-none " + moodFx}
            style={{ imageRendering: "pixelated" }}
            title={stage.title}
          >
            {stage.sprite}
          </div>
          <div className="font-pixel text-[8px] text-rpg-accent mt-2">{stage.title.toUpperCase()}</div>
          <div className="text-[9px] text-white/40 mt-1">{info.face} {info.label}</div>
        </div>

        {/* Speech + evolution */}
        <div className="flex-1 min-w-0">
          <div className="bg-[#0b0d1c]/90 p-3 relative shadow-[0_0_0_2px_var(--rpg-frame),0_0_0_4px_var(--rpg-outline)]">
            <span className="absolute -left-4 top-4 font-pixel text-xs" style={{ color: "var(--rpg-frame)" }}>◀</span>
            <p className="text-base md:text-lg">
              {mascotLoading ? "..." : mascotText}
              <span className="blink-caret ml-1 text-rpg-accent">▼</span>
            </p>
            {mood === "sick" || mood === "lonely" ? (
              <p className="text-xs text-rpg-health mt-2">Your companion {info.line}</p>
            ) : null}
          </div>

          {/* Evolution track */}
          <div className="mt-3">
            <div className="flex items-center justify-between mb-1">
              <span className="font-pixel text-[8px] text-white/50">EVOLUTION</span>
              <span className="font-pixel text-[8px] text-white/50">
                {nextStage ? `LVL ${nextStage.minLevel} → ${nextStage.title}` : "MAX FORM"}
              </span>
            </div>
            <div className="h-4 rpg-panel relative overflow-hidden">
              <div className="absolute inset-y-0 left-0 xp-bar-fill transition-all duration-700" style={{ width: `${evoPct}%` }} />
              <div className="absolute inset-0 hud-segments" />
            </div>
            <div className="flex gap-1 mt-2">
              {PET_STAGES.map((st, i) => (
                <span
                  key={st.title}
                  title={`${st.title} (Lv ${st.minLevel})`}
                  className={"text-lg " + (i <= stageIdx ? "" : "grayscale opacity-30")}
                >
                  {st.sprite}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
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
