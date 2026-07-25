import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/focus")({
  head: () => ({
    meta: [
      { title: "Focus Timer — Mana Recharge | FocusU" },
      { name: "description", content: "Retro pomodoro focus timer. Earn XP per session." },
      { property: "og:title", content: "Focus Timer — FocusU" },
      { property: "og:description", content: "25-min focus sessions with pixel-CRT vibes." },
    ],
  }),
  component: () => (
    <AppShell>
      <FocusPage />
    </AppShell>
  ),
});

function FocusPage() {
  const hydrated = useHydrated();
  const subjects = useStore((s) => s.subjects);
  const [minutes, setMinutes] = useState(25);
  const [subjectId, setSubjectId] = useState<string>("");
  const [remaining, setRemaining] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) setRemaining(minutes * 60);
  }, [minutes, running]);

  useEffect(() => {
    if (!running) return;
    timer.current = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          setRunning(false);
          actions.logFocusSession(minutes, subjectId || null);
          try {
            new Audio("data:audio/wav;base64,UklGRlIAAABXQVZFZm10IBAAAAABAAEAgD4AAAB9AAACABAAZGF0YQ4AAAB/f4B/f4B/f4B/f4B/f4A=").play();
          } catch {}
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [running, minutes, subjectId]);

  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  if (!hydrated) return null;

  return (
    <>
      <PixelPanel>
        <div className="text-center space-y-6 py-6">
          <div className="font-pixel text-[10px] text-rpg-mana">MANA RECHARGE</div>
          <div className="font-pixel text-6xl md:text-8xl text-rpg-mana tracking-widest tabular-nums">
            {mm}:{ss}
          </div>
          <div className="flex gap-3 justify-center flex-wrap">
            {[15, 25, 45, 60].map((m) => (
              <button
                key={m}
                onClick={() => !running && setMinutes(m)}
                disabled={running}
                className={
                  "px-4 py-2 font-pixel text-[10px] " +
                  (minutes === m ? "bg-rpg-mana text-white pixel-button" : "bg-zinc-800 text-white/60")
                }
              >
                {m}m
              </button>
            ))}
          </div>
          <div className="flex justify-center">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              disabled={running}
              className="bg-black/40 border-2 border-rpg-border/30 p-3 font-mono"
            >
              <option value="">— unassigned —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.icon} {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 justify-center">
            {running ? (
              <PixelBtn variant="danger" size="lg" onClick={() => setRunning(false)}>
                PAUSE
              </PixelBtn>
            ) : (
              <PixelBtn variant="xp" size="lg" onClick={() => setRunning(true)}>
                CAST FOCUS
              </PixelBtn>
            )}
            <PixelBtn
              variant="ghost"
              size="lg"
              onClick={() => {
                setRunning(false);
                setRemaining(minutes * 60);
              }}
            >
              RESET
            </PixelBtn>
            <PixelBtn
              variant="ghost"
              size="lg"
              title="Record study you did away from the timer. Counts toward stats & streak, but grants no XP."
              onClick={() => {
                actions.logFocusSession(minutes, subjectId || null, false);
                setRunning(false);
                setRemaining(minutes * 60);
              }}
            >
              LOG {minutes}m (NO XP)
            </PixelBtn>
          </div>
          <p className="text-sm text-white/50">
            Completing a timed session grants {minutes * 5} XP and {Math.round(minutes / 2)} gold.
            Manual logs count toward stats and streak only — no farming, hero.
          </p>
        </div>
      </PixelPanel>
    </>
  );
}
