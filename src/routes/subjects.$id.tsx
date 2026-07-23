import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelInput, PixelPanel, PixelTextarea, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/subjects/$id")({
  head: () => ({ meta: [{ title: "Subject | Study Squire" }] }),
  component: () => (
    <AppShell>
      <SubjectDetail />
    </AppShell>
  ),
});

function SubjectDetail() {
  const { id } = useParams({ from: "/subjects/$id" });
  const hydrated = useHydrated();
  const subject = useStore((s) => s.subjects.find((x) => x.id === id));
  const sessionsForSub = useStore((s) =>
    s.sessions.filter((sess) => sess.subjectId === id).reduce((a, b) => a + b.minutes, 0),
  );
  const [notes, setNotes] = useState("");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");

  useEffect(() => {
    if (subject) {
      setNotes(subject.notes);
      setName(subject.name);
      setIcon(subject.icon);
    }
  }, [subject?.id]);

  if (!hydrated) return null;
  if (!subject) {
    return (
      <PixelPanel>
        <p>Subject not found. <Link to="/subjects" className="text-rpg-accent underline">Back to Skill Tree</Link></p>
      </PixelPanel>
    );
  }

  return (
    <>
      <PixelPanel>
        <div className="flex items-center gap-4 mb-4">
          <div className="text-6xl">{subject.icon}</div>
          <div className="flex-1">
            <h2 className="font-pixel text-sm md:text-base">{subject.name.toUpperCase()}</h2>
            <div className="flex gap-3 mt-2 items-center flex-wrap">
              <Badge tone="xp">LVL {subject.level}</Badge>
              <span className="text-sm">{subject.xp}/{subject.level * 100} XP</span>
              <span className="text-sm text-white/60">{sessionsForSub}m studied</span>
              {subject.weakest && <Badge tone="danger">WEAKEST SKILL</Badge>}
            </div>
          </div>
          <PixelBtn variant={subject.weakest ? "ghost" : "danger"} size="sm" onClick={() => actions.setWeakest(id)}>
            {subject.weakest ? "IS WEAKEST" : "MARK WEAKEST"}
          </PixelBtn>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-pixel mb-2">NAME</label>
            <PixelInput value={name} onChange={(e) => setName(e.target.value)} onBlur={() => actions.updateSubject(id, { name })} />
          </div>
          <div>
            <label className="block text-xs font-pixel mb-2">ICON</label>
            <PixelInput value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={2} onBlur={() => actions.updateSubject(id, { icon })} />
          </div>
          <div className="flex items-end">
            <PixelBtn variant="danger" size="sm" onClick={() => { if (confirm("Banish this subject?")) { actions.deleteSubject(id); window.history.back(); } }}>
              BANISH
            </PixelBtn>
          </div>
        </div>
      </PixelPanel>

      <PixelPanel title="MATERIAL / GRIMOIRE">
        <p className="text-sm text-white/60 mb-3">
          Paste your notes, chapter summaries, or study material. The Wizard Chat will use this as ground truth when tutoring you.
        </p>
        <PixelTextarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={10}
          placeholder="Paste lecture notes, textbook excerpts, formulas..."
        />
        <div className="mt-3 flex gap-3">
          <PixelBtn
            variant="accent"
            onClick={() => actions.updateSubject(id, { notes })}
          >
            SAVE GRIMOIRE
          </PixelBtn>
          <Link to="/tutor">
            <PixelBtn variant="primary">SUMMON TUTOR</PixelBtn>
          </Link>
        </div>
      </PixelPanel>
    </>
  );
}
