import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelInput, PixelPanel, PixelTextarea, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { analyzeMistakes } from "@/lib/ai.functions";

export const Route = createFileRoute("/gradebook")({
  head: () => ({
    meta: [
      { title: "Gradebook — Log & Learn | Study Squire" },
      { name: "description", content: "Log grades and mistakes. AI analyzes patterns and suggests how to fix them." },
      { property: "og:title", content: "Gradebook — Study Squire" },
      { property: "og:description", content: "Turn every quiz into a lesson with AI mistake analysis." },
    ],
  }),
  component: () => (
    <AppShell>
      <GradebookPage />
    </AppShell>
  ),
});

function GradebookPage() {
  const hydrated = useHydrated();
  const subjects = useStore((s) => s.subjects);
  const grades = useStore((s) => s.grades);
  const call = useServerFn(analyzeMistakes);

  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [score, setScore] = useState(0);
  const [outOf, setOutOf] = useState(100);
  const [mistakes, setMistakes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  if (!hydrated) return null;

  async function analyze(id: string) {
    const g = grades.find((x) => x.id === id);
    const sub = subjects.find((s) => s.id === g?.subjectId);
    if (!g || !sub) return;
    setBusy(id);
    try {
      const r = await call({
        data: { subject: sub.name, score: g.score, outOf: g.outOf, mistakes: g.mistakes },
      });
      actions.setGradeSuggestion(id, r.suggestion);
    } catch {
      alert("Analyzer offline.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PixelPanel title="LOG A GRADE">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-pixel mb-2">SUBJECT</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full bg-black/40 border-2 border-rpg-border/30 p-3 font-mono"
            >
              <option value="">— select —</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.icon} {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-pixel mb-2">TITLE</label>
            <PixelInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Chapter 4 quiz" />
          </div>
          <div>
            <label className="block text-xs font-pixel mb-2">SCORE</label>
            <PixelInput type="number" value={score} onChange={(e) => setScore(Number(e.target.value))} />
          </div>
          <div>
            <label className="block text-xs font-pixel mb-2">OUT OF</label>
            <PixelInput type="number" value={outOf} onChange={(e) => setOutOf(Number(e.target.value))} />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-pixel mb-2">MISTAKES / NOTES</label>
            <PixelTextarea value={mistakes} onChange={(e) => setMistakes(e.target.value)} rows={4} placeholder="Describe the questions you got wrong and why..." />
          </div>
        </div>
        <div className="mt-4">
          <PixelBtn
            variant="accent"
            disabled={!subjectId || !title.trim()}
            onClick={() => {
              actions.addGrade({ subjectId, title: title.trim(), score, outOf, mistakes });
              setTitle("");
              setScore(0);
              setMistakes("");
            }}
          >
            RECORD IN LEDGER
          </PixelBtn>
        </div>
      </PixelPanel>

      <PixelPanel title={`LEDGER (${grades.length})`}>
        {grades.length === 0 ? (
          <p className="text-white/50">No grades recorded yet.</p>
        ) : (
          <div className="space-y-3">
            {[...grades].reverse().map((g) => {
              const sub = subjects.find((s) => s.id === g.subjectId);
              const pct = Math.round((g.score / g.outOf) * 100);
              const tone = pct >= 80 ? "xp" : pct >= 60 ? "accent" : "danger";
              return (
                <div key={g.id} className="bg-black/30 p-4 border border-white/10">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-lg">{g.title}</h4>
                        {sub && <span className="text-sm text-white/60" style={{ color: sub.color }}>{sub.icon} {sub.name}</span>}
                        <Badge tone={tone as "xp" | "accent" | "danger"}>{pct}%</Badge>
                      </div>
                      <div className="text-sm text-white/60 mt-1">
                        {g.score}/{g.outOf} · {new Date(g.createdAt).toLocaleDateString()}
                      </div>
                      {g.mistakes && <p className="text-sm mt-2 text-white/80 whitespace-pre-wrap">{g.mistakes}</p>}
                    </div>
                    <div className="flex gap-2">
                      <PixelBtn size="sm" variant="accent" disabled={busy === g.id} onClick={() => analyze(g.id)}>
                        {busy === g.id ? "..." : g.suggestion ? "RE-ANALYZE" : "AI ANALYZE"}
                      </PixelBtn>
                      <PixelBtn size="sm" variant="danger" onClick={() => actions.deleteGrade(g.id)}>X</PixelBtn>
                    </div>
                  </div>
                  {g.suggestion && (
                    <div className="mt-3 p-3 bg-rpg-xp/10 border-l-4 border-rpg-xp text-base whitespace-pre-wrap">
                      ▸ {g.suggestion}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </PixelPanel>
    </>
  );
}
