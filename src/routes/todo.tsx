import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelPanel, PixelBtn, PixelInput, Badge, PixelTextarea } from "@/components/PixelBtn";
import { actions, useHydrated, useStore, type Task } from "@/lib/store";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { breakdownTask } from "@/lib/ai.functions";

export const Route = createFileRoute("/todo")({
  head: () => ({
    meta: [
      { title: "Quest Log — Tasks | Study Squire" },
      { name: "description", content: "AI-broken-down tasks with time estimates. Complete quests, earn XP and gold." },
      { property: "og:title", content: "Quest Log — Study Squire" },
      { property: "og:description", content: "Break large tasks into achievable subtasks with AI." },
    ],
  }),
  component: () => (
    <AppShell>
      <TodoPage />
    </AppShell>
  ),
});

function TodoPage() {
  const hydrated = useHydrated();
  const tasks = useStore((s) => s.tasks);
  const subjects = useStore((s) => s.subjects);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [subjectId, setSubjectId] = useState<string>("");
  const [estimate, setEstimate] = useState(45);
  const [priority, setPriority] = useState<Task["priority"]>("normal");
  const [busyBreakdown, setBusyBreakdown] = useState<string | null>(null);
  const call = useServerFn(breakdownTask);

  if (!hydrated) return null;

  const open = tasks.filter((t) => !t.done && !t.parentId);
  const done = tasks.filter((t) => t.done);

  async function doBreakdown(t: Task) {
    setBusyBreakdown(t.id);
    try {
      const r = await call({
        data: { title: t.title, detail: t.detail, totalMinutes: t.estimateMin },
      });
      actions.addSubtasks(t.id, r.subtasks);
    } catch (e) {
      alert("The strategist is offline.");
    } finally {
      setBusyBreakdown(null);
    }
  }

  return (
    <>
      <PixelPanel title="FORGE NEW QUEST">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-pixel mb-2">TITLE</label>
            <PixelInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Study Krebs cycle" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-pixel mb-2">DETAILS (OPTIONAL)</label>
            <PixelTextarea value={detail} onChange={(e) => setDetail(e.target.value)} rows={2} placeholder="Anything the AI should know when breaking this down..." />
          </div>
          <div>
            <label className="block text-xs font-pixel mb-2">SUBJECT</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full bg-black/40 border-2 border-rpg-border/30 p-3 text-base font-mono"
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
            <label className="block text-xs font-pixel mb-2">ESTIMATE (MIN)</label>
            <PixelInput type="number" value={estimate} onChange={(e) => setEstimate(Number(e.target.value))} min={5} max={600} />
          </div>
          <div>
            <label className="block text-xs font-pixel mb-2">PRIORITY</label>
            <div className="flex gap-2">
              {(["normal", "alpha", "boss"] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  className={
                    "px-3 py-2 font-pixel text-[9px] " +
                    (priority === p
                      ? p === "boss"
                        ? "bg-rpg-health text-white pixel-button"
                        : p === "alpha"
                          ? "bg-rpg-accent text-black pixel-button"
                          : "bg-rpg-border text-white pixel-button"
                      : "bg-zinc-800 text-white/60")
                  }
                >
                  {p.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-end">
            <PixelBtn
              variant="accent"
              disabled={!title.trim()}
              onClick={() => {
                actions.addTask({
                  title: title.trim(),
                  detail,
                  subjectId: subjectId || null,
                  estimateMin: estimate,
                  priority,
                });
                setTitle("");
                setDetail("");
              }}
            >
              FORGE QUEST
            </PixelBtn>
          </div>
        </div>
      </PixelPanel>

      <PixelPanel title={`ACTIVE QUESTS (${open.length})`}>
        {open.length === 0 ? (
          <p className="text-white/50 text-center py-6">No active quests. Forge one above.</p>
        ) : (
          <div className="space-y-3">
            {open.map((t) => {
              const sub = subjects.find((s) => s.id === t.subjectId);
              const children = tasks.filter((x) => x.parentId === t.id);
              return (
                <div key={t.id}>
                  <div className="bg-black/30 p-4 border border-white/10 flex items-center gap-4">
                    <button
                      aria-label="Complete"
                      onClick={() => actions.toggleTask(t.id)}
                      className="size-6 border-2 border-rpg-accent shrink-0 hover:bg-rpg-accent/30"
                    />
                    <div className="flex-grow">
                      <p className="text-lg">{t.title}</p>
                      <div className="flex gap-3 mt-1 items-center flex-wrap text-xs">
                        {sub && <span style={{ color: sub.color }}>{sub.icon} {sub.name}</span>}
                        <span className="text-rpg-xp">+{t.xp} XP</span>
                        <span className="text-white/40">{t.estimateMin}m</span>
                        {t.priority !== "normal" && <Badge tone={t.priority === "boss" ? "danger" : "accent"}>{t.priority.toUpperCase()}</Badge>}
                      </div>
                    </div>
                    <PixelBtn size="sm" variant="ghost" disabled={busyBreakdown === t.id} onClick={() => doBreakdown(t)}>
                      {busyBreakdown === t.id ? "..." : "AI BREAKDOWN"}
                    </PixelBtn>
                    <PixelBtn size="sm" variant="danger" onClick={() => actions.deleteTask(t.id)}>
                      X
                    </PixelBtn>
                  </div>
                  {children.length > 0 && (
                    <div className="mt-2 ml-8 space-y-2">
                      {children.map((c) => (
                        <div key={c.id} className="bg-black/20 p-3 border-l-4 border-rpg-border/60 flex items-center gap-3">
                          <button
                            onClick={() => actions.toggleTask(c.id)}
                            className={
                              "size-5 border-2 border-rpg-xp shrink-0 " + (c.done ? "bg-rpg-xp" : "")
                            }
                          />
                          <span className={"flex-grow text-base " + (c.done ? "line-through opacity-50" : "")}>
                            {c.title}
                          </span>
                          <span className="text-xs text-white/50">{c.estimateMin}m</span>
                          <span className="text-xs text-rpg-xp">+{c.xp}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </PixelPanel>

      {done.length > 0 && (
        <PixelPanel title={`VANQUISHED (${done.length})`}>
          <div className="space-y-2">
            {done.slice(-10).reverse().map((t) => (
              <div key={t.id} className="bg-black/20 p-3 border border-white/5 flex items-center gap-3 opacity-60">
                <div className="size-5 border-2 border-rpg-xp bg-rpg-xp" />
                <span className="flex-grow line-through">{t.title}</span>
                <span className="text-xs text-rpg-xp">+{t.xp} XP</span>
                <button onClick={() => actions.toggleTask(t.id)} className="text-xs text-white/40 hover:text-white">↺</button>
              </div>
            ))}
          </div>
        </PixelPanel>
      )}
    </>
  );
}
