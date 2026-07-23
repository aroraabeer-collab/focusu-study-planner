import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { PixelBtn } from "@/components/PixelBtn";
import { actions, useStore, type ScheduleBlock } from "@/lib/store";

export const Route = createFileRoute("/timetable")({
  head: () => ({
    meta: [
      { title: "Timetable — Study Squire" },
      { name: "description", content: "Plan your weekly study quests on a pixel-art timetable calendar." },
      { property: "og:title", content: "Timetable — Study Squire" },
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
  const { schedule, subjects } = useStore((s) => ({ schedule: s.schedule, subjects: s.subjects }));
  const [editing, setEditing] = useState<ScheduleBlock | null>(null);
  const [creating, setCreating] = useState<{ day: number; startMin: number } | null>(null);

  return (
    <AppShell>
      <section className="bg-rpg-card pixel-border p-4 md:p-6">
        <div className="flex justify-between items-center mb-4 flex-wrap gap-3">
          <h2 className="font-pixel text-sm text-rpg-accent">◆ WEEKLY TIMETABLE</h2>
          <PixelBtn onClick={() => setCreating({ day: 0, startMin: 9 * 60 })}>+ ADD BLOCK</PixelBtn>
        </div>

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
                <div key={dayIdx} className="relative border-l border-rpg-border/40">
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
                          className="absolute inset-x-1 pixel-border text-left p-1 overflow-hidden hover:brightness-110"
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
          ▸ CLICK EMPTY SLOT TO ADD ▸ CLICK BLOCK TO EDIT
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
