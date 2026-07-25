import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel } from "@/components/PixelBtn";
import { AVERAGE_STUDENT, selectors, useHydrated, useStore } from "@/lib/store";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { analyzeHabits } from "@/lib/ai.functions";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";

export const Route = createFileRoute("/stats")({
  head: () => ({
    meta: [
      { title: "Stats — Weekly Analytics | FocusU" },
      { name: "description", content: "Weekly study analytics, subject breakdown, and AI habit analysis." },
      { property: "og:title", content: "Stats — FocusU" },
      { property: "og:description", content: "Track your learning habits and compare to the average student." },
    ],
  }),
  component: () => (
    <AppShell>
      <StatsPage />
    </AppShell>
  ),
});

function StatsPage() {
  const hydrated = useHydrated();
  const state = useStore((s) => s);
  const call = useServerFn(analyzeHabits);
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!hydrated) return null;

  const week = selectors.minutesByDay(state);
  const bySubject = selectors.minutesBySubject(state);
  const weekTotal = selectors.totalMinutesThisWeek(state);
  const avgPerDay = Math.round(weekTotal / 7);
  const tasksThisWeek = state.tasks.filter(
    (t) => t.done && t.completedAt && t.completedAt > Date.now() - 7 * 86400000,
  ).length;

  async function runAnalysis() {
    setLoading(true);
    try {
      const r = await call({
        data: {
          minutesByDay: week,
          minutesBySubject: bySubject.map((b) => ({ name: b.name, minutes: b.minutes })),
          streak: state.streak,
        },
      });
      setAnalysis(r.text);
    } catch {
      setAnalysis("The oracle is quiet. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Streak" value={`${state.streak}d`} tone="accent" />
        <Stat label="Week min" value={`${weekTotal}m`} tone="xp" />
        <Stat label="Avg/day" value={`${avgPerDay}m`} tone="mana" />
        <Stat label="Wins/week" value={`${tasksThisWeek}`} tone="gold" />
      </div>

      <PixelPanel title="WEEKLY FOCUS (MIN)">
        <div className="h-64">
          <ResponsiveContainer>
            <BarChart data={week.map((d) => ({ day: d.date.slice(5), minutes: d.minutes }))}>
              <CartesianGrid strokeDasharray="4 4" stroke="#3b5dc9" opacity={0.25} />
              <XAxis dataKey="day" stroke="#ffffff80" style={{ fontFamily: "VT323", fontSize: 14 }} />
              <YAxis stroke="#ffffff80" style={{ fontFamily: "VT323", fontSize: 14 }} />
              <Tooltip
                contentStyle={{
                  background: "#1a1c2c",
                  border: "2px solid #3b5dc9",
                  fontFamily: "VT323",
                  color: "#fff",
                }}
              />
              <Bar dataKey="minutes" fill="#a7f070" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </PixelPanel>

      <PixelPanel title="MINUTES BY SUBJECT">
        {bySubject.every((b) => b.minutes === 0) ? (
          <p className="text-white/50">No focus sessions yet. Cast focus to fill the chart.</p>
        ) : (
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={bySubject} layout="vertical">
                <CartesianGrid strokeDasharray="4 4" stroke="#3b5dc9" opacity={0.25} />
                <XAxis type="number" stroke="#ffffff80" style={{ fontFamily: "VT323", fontSize: 14 }} />
                <YAxis type="category" dataKey="name" stroke="#ffffff80" width={100} style={{ fontFamily: "VT323", fontSize: 14 }} />
                <Tooltip contentStyle={{ background: "#1a1c2c", border: "2px solid #3b5dc9", fontFamily: "VT323", color: "#fff" }} />
                <Bar dataKey="minutes">
                  {bySubject.map((s, i) => (
                    <Cell key={i} fill={s.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </PixelPanel>

      <PixelPanel title="VS. AVERAGE STUDENT">
        <p className="text-xs text-white/40 mb-3">Sample benchmark values — for motivation, not a live dataset.</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Compare label="Min/day" you={avgPerDay} avg={AVERAGE_STUDENT.minutesPerDay} suffix="m" />
          <Compare label="Wins/week" you={tasksThisWeek} avg={AVERAGE_STUDENT.tasksPerWeek} />
          <Compare label="Streak" you={state.streak} avg={AVERAGE_STUDENT.streak} suffix="d" />
        </div>
      </PixelPanel>

      <PixelPanel title="AI HABIT ANALYSIS">
        <PixelBtn variant="accent" onClick={runAnalysis} disabled={loading}>
          {loading ? "..." : "CONSULT ORACLE"}
        </PixelBtn>
        {analysis && (
          <div className="mt-4 bg-black/40 p-4 border-2 border-rpg-border/30 whitespace-pre-wrap text-base leading-relaxed">
            {analysis}
          </div>
        )}
      </PixelPanel>
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: "accent" | "xp" | "mana" | "gold" }) {
  const c =
    tone === "xp" ? "text-rpg-xp" : tone === "mana" ? "text-rpg-mana" : tone === "gold" ? "text-rpg-gold" : "text-rpg-accent";
  return (
    <div className="bg-rpg-card p-4 pixel-border">
      <div className="text-[9px] font-pixel text-white/50 mb-2">{label.toUpperCase()}</div>
      <div className={"font-pixel text-lg " + c}>{value}</div>
    </div>
  );
}

function Compare({ label, you, avg, suffix = "" }: { label: string; you: number; avg: number; suffix?: string }) {
  const better = you >= avg;
  return (
    <div className="bg-black/40 p-4 border-2 border-rpg-border/30">
      <div className="text-[9px] font-pixel mb-2 text-white/50">{label.toUpperCase()}</div>
      <div className="flex justify-between text-lg">
        <span className={better ? "text-rpg-xp font-pixel" : "text-rpg-health font-pixel"}>
          YOU {you}
          {suffix}
        </span>
        <span className="text-white/40 font-pixel">
          AVG {avg}
          {suffix}
        </span>
      </div>
    </div>
  );
}
