import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/AppShell";
import { PixelBtn } from "@/components/PixelBtn";
import { actions, useStore, type ScheduleBlock } from "@/lib/store";
import { autoScheduleTasks } from "@/lib/ai.functions";

export const Route = createFileRoute("/timetable")({
  head: () => ({
    meta: [
      { title: "Timetable — FocusU" },
      { name: "description", content: "Plan your weekly study quests on a pixel-art timetable calendar." },
      { property: "og:title", content: "Timetable — FocusU" },
      { property: "og:description", content: "Drag your study sessions across a weekly grid." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TimetablePage,
});

const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
const HOUR_START = 6;
const HOUR_END = 22;
const HOURS = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i);
const HOUR_PX = 48;

function fmt(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function TimetablePage() {
  const { schedule, subjects, tasks } = useStore((s) => ({ schedule: s.schedule, subjects: s.subjects, tasks: s.tasks }));
  const [editing, setEditing] = useState<ScheduleBlock | null>(null);
  const [creating, setCreating] = useState<{ day: number; startMin: number } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const callAutoSchedule = useServerFn(autoScheduleTasks);

  const DAY_START = HOUR_START * 60;
  const DAY_END = HOUR_END * 60;

  // Open, top-level quests (skip completed and AI subtasks).
  const openTasks = tasks.filter((t) => !t.done && !t.parentId);

  async function autoSchedule() {
    if (openTasks.length === 0) {
      setAiNote("No open quests to schedule. Add some in the Quest Log first.");
      return;
    }
    setAiBusy(true);
    setAiNote(null);
    try {
      const r = await callAutoSchedule({
        data: {
          tasks: openTasks.map((t) => ({
            id: t.id,
            title: t.title,
            subject: subjects.find((s) => s.id === t.subjectId)?.name ?? null,
            estimateMin: t.estimateMin,
            priority: t.priority,
          })),
          existing: schedule.map((b) => ({ day: b.day, startMin: b.startMin, durationMin: b.durationMin })),
          dayStartMin: DAY_START,
          dayEndMin: DAY_END,
          sessionMaxMin: 90,
        },
      });
      let added = 0;
      for (const b of r.blocks) {
        const task = openTasks.find((t) => t.id === b.taskId);
        if (!task) continue;
        // clamp everything into the visible grid so nothing lands off-screen
        const day = Math.max(0, Math.min(6, Math.round(b.day)));
        const duration = Math.max(15, Math.min(Math.round(b.durationMin) || task.estimateMin, DAY_END - DAY_START));
        const startMin = Math.max(DAY_START, Math.min(Math.round(b.startMin), DAY_END - duration));
        actions.addScheduleBlock({ title: task.title, subjectId: task.subjectId, day, startMin, durationMin: duration });
        added++;
      }
      setAiNote(added ? `▸ ${r.reasoning} (${added} quest${added === 1 ? "" : "s"} scheduled)` : "The strategist couldn't find free slots — clear some space and retry.");
    } catch {
      setAiNote("The strategist's map got smudged. Try again.");
    } finally {
      setAiBusy(false);
    }
  }

  // Drop a dragged block onto a day column: compute snapped start time from drop Y.
  function dropOnDay(e: React.DragEvent<HTMLDivElement>, dayIdx: number) {
    e.preventDefault();
    const id = e.dataTransfer.getData("blockId") || dragId;
    if (!id) return;
    const block = schedule.find((b) => b.id === id);
    if (!block) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    let startMin = HOUR_START * 60 + Math.round(((y / HOUR_PX) * 60) / 15) * 15;
    // clamp inside the visible grid
    startMin = Math.max(HOUR_START * 60, Math.min(startMin, HOUR_END * 60 - block.durationMin));
    actions.updateScheduleBlock(id, { day: dayIdx, startMin });
    setDragId(null);
  }

  return (
    <AppShell>
      <section className="bg-rpg-card pixel-border p-4 md:p-6">
        <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
          <h2 className="font-pixel text-sm text-rpg-accent">◆ WEEKLY TIMETABLE</h2>
          <div className="flex gap-2 flex-wrap">
            <PixelBtn variant="accent" onClick={autoSchedule} disabled={aiBusy}>
              {aiBusy ? "PLOTTING..." : "⚡ AI AUTO-PLAN"}
            </PixelBtn>
            <PixelBtn onClick={() => setCreating({ day: 0, startMin: 9 * 60 })}>+ ADD BLOCK</PixelBtn>
          </div>
        </div>

        {aiNote && (
          <div className="mb-4 p-3 bg-rpg-xp/10 border-l-4 border-rpg-xp text-sm">{aiNote}</div>
        )}

        <div className="overflow-x-auto">
          <div className="min-w-[720px]">
            {/* Header */}
            <div className="grid" style={{ gridTemplateColumns: `48px repeat(7, 1fr)` }}>
              <div />
              {DAYS.map((d) => (
                <div key={d} className="font-pixel text-[10px] text-center py-2 border-b-2 border-rpg-border">
                  {d}
                </div>
              ))}
            </div>

            {/* Grid */}
            <div className="grid relative" style={{ gridTemplateColumns: `48px repeat(7, 1fr)` }}>
              {/* Hour labels */}
              <div>
                {HOURS.map((h) => (
                  <div key={h} className="font-pixel text-[9px] text-zinc-500 text-right pr-1" style={{ height: HOUR_PX }}>
                    {String(h).padStart(2, "0")}:00
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {DAYS.map((_, dayIdx) => (
                <div
                  key={dayIdx}
                  className="relative border-l border-rpg-border/40"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => dropOnDay(e, dayIdx)}
                >
                  {HOURS.map((h) => (
                    <button
                      key={h}
                      onClick={() => setCreating({ day: dayIdx, startMin: h * 60 })}
                      className="block w-full border-b border-rpg-border/20 hover:bg-white/5"
                      style={{ height: HOUR_PX }}
                      aria-label={`Add block ${DAYS[dayIdx]} ${h}:00`}
                    />
                  ))}

                  {schedule
                    .filter((b) => b.day === dayIdx)
                    .map((b) => {
                      const sub = subjects.find((s) => s.id === b.subjectId);
                      const top = ((b.startMin - HOUR_START * 60) / 60) * HOUR_PX;
                      const height = (b.durationMin / 60) * HOUR_PX;
                      return (
                        <button
                          key={b.id}
                          onClick={() => setEditing(b)}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("blockId", b.id);
                            e.dataTransfer.effectAllowed = "move";
                            setDragId(b.id);
                          }}
                          onDragEnd={() => setDragId(null)}
                          className={
                            "absolute inset-x-1 pixel-border text-left p-1 overflow-hidden hover:brightness-110 cursor-grab active:cursor-grabbing " +
                            (dragId === b.id ? "opacity-50" : "")
                          }
                          style={{
                            top,
                            height,
                            backgroundColor: sub?.color ?? "#3b5dc9",
                          }}
                        >
                          <div className="font-pixel text-[9px] text-white drop-shadow-[1px_1px_0_rgba(0,0,0,0.8)]">
                            {fmt(b.startMin)}
                          </div>
                          <div className="text-[11px] text-white leading-tight drop-shadow-[1px_1px_0_rgba(0,0,0,0.8)]">
                            {b.title}
                          </div>
                        </button>
                      );
                    })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="font-pixel text-[9px] text-zinc-500 mt-4">
          ▸ CLICK EMPTY SLOT TO ADD ▸ CLICK BLOCK TO EDIT ▸ DRAG BLOCK TO MOVE
        </p>
      </section>

      {(editing || creating) && (
        <BlockEditor
          block={editing}
          initial={creating ?? undefined}
          onClose={() => {
            setEditing(null);
            setCreating(null);
          }}
        />
      )}
    </AppShell>
  );
}

function BlockEditor({
  block,
  initial,
  onClose,
}: {
  block: ScheduleBlock | null;
  initial?: { day: number; startMin: number };
  onClose: () => void;
}) {
  const subjects = useStore((s) => s.subjects);
  const [title, setTitle] = useState(block?.title ?? "Study session");
  const [subjectId, setSubjectId] = useState<string | null>(block?.subjectId ?? subjects[0]?.id ?? null);
  const [day, setDay] = useState(block?.day ?? initial?.day ?? 0);
  const [startMin, setStartMin] = useState(block?.startMin ?? initial?.startMin ?? 9 * 60);
  const [durationMin, setDurationMin] = useState(block?.durationMin ?? 60);

  const save = () => {
    if (block) {
      actions.updateScheduleBlock(block.id, { title, subjectId, day, startMin, durationMin });
    } else {
      actions.addScheduleBlock({ title, subjectId, day, startMin, durationMin });
    }
    onClose();
  };

  const del = () => {
    if (block) actions.deleteScheduleBlock(block.id);
    onClose();
  };

  const hh = String(Math.floor(startMin / 60)).padStart(2, "0");
  const mm = String(startMin % 60).padStart(2, "0");

  return (
    <div className="fixed inset-0 bg-black/70 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-rpg-card pixel-border p-6 max-w-md w-full space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-pixel text-sm text-rpg-accent">{block ? "◆ EDIT BLOCK" : "◆ NEW BLOCK"}</h3>

        <label className="block">
          <span className="font-pixel text-[10px] text-zinc-400">TITLE</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full mt-1 bg-black border-2 border-rpg-border p-2 text-sm"
          />
        </label>

        <label className="block">
          <span className="font-pixel text-[10px] text-zinc-400">SUBJECT</span>
          <select
            value={subjectId ?? ""}
            onChange={(e) => setSubjectId(e.target.value || null)}
            className="w-full mt-1 bg-black border-2 border-rpg-border p-2 text-sm"
          >
            <option value="">— none —</option>
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.icon} {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="font-pixel text-[10px] text-zinc-400">DAY</span>
          <select
            value={day}
            onChange={(e) => setDay(Number(e.target.value))}
            className="w-full mt-1 bg-black border-2 border-rpg-border p-2 text-sm"
          >
            {DAYS.map((d, i) => (
              <option key={d} value={i}>
                {d}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="font-pixel text-[10px] text-zinc-400">START</span>
            <input
              type="time"
              value={`${hh}:${mm}`}
              onChange={(e) => {
                const [h, m] = e.target.value.split(":").map(Number);
                setStartMin(h * 60 + m);
              }}
              className="w-full mt-1 bg-black border-2 border-rpg-border p-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="font-pixel text-[10px] text-zinc-400">DURATION (MIN)</span>
            <input
              type="number"
              min={15}
              step={15}
              value={durationMin}
              onChange={(e) => setDurationMin(Math.max(15, Number(e.target.value)))}
              className="w-full mt-1 bg-black border-2 border-rpg-border p-2 text-sm"
            />
          </label>
        </div>

        <div className="flex justify-between gap-2 pt-2">
          {block ? (
            <PixelBtn onClick={del} variant="danger">
              DELETE
            </PixelBtn>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <PixelBtn onClick={onClose} variant="ghost">
              CANCEL
            </PixelBtn>
            <PixelBtn onClick={save}>SAVE</PixelBtn>
          </div>
        </div>
      </div>
    </div>
  );
}
