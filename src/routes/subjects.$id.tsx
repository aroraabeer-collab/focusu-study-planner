import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelInput, PixelPanel, PixelTextarea, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/subjects/$id")({
  head: () => ({ meta: [{ title: "Subject | FocusU" }] }),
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

      <WorksheetsPanel subjectId={id} />
    </>
  );
}

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)}MB`;
}

function WorksheetsPanel({ subjectId }: { subjectId: string }) {
  const worksheets = useStore((s) => s.subjects.find((x) => x.id === subjectId)?.worksheets ?? []);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      for (const file of Array.from(files)) {
        if (file.size > 4 * 1024 * 1024) {
          setError(`"${file.name}" is over 4MB — too big for local storage.`);
          continue;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(r.result as string);
          r.onerror = () => reject(r.error);
          r.readAsDataURL(file);
        });
        actions.addWorksheet(subjectId, {
          name: file.name,
          mime: file.type || "application/octet-stream",
          dataUrl,
          size: file.size,
        });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const iconFor = (mime: string) => {
    if (mime.startsWith("image/")) return "🖼️";
    if (mime === "application/pdf") return "📕";
    if (mime.includes("word") || mime.includes("document")) return "📄";
    if (mime.includes("sheet") || mime.includes("excel") || mime.includes("csv")) return "📊";
    if (mime.startsWith("text/")) return "📝";
    return "📎";
  };

  return (
    <PixelPanel title="WORKSHEETS / SCROLLS">
      <p className="text-sm text-white/60 mb-3">
        Stash PDFs, images, or docs for this subject. Everything is stored locally on this device — and the Wizard Chat can read them.
      </p>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFiles(e.dataTransfer.files);
        }}
        className={
          "border-2 border-dashed p-6 text-center transition-colors " +
          (dragOver ? "border-rpg-accent bg-rpg-accent/10" : "border-rpg-border/40 bg-black/20")
        }
      >
        <p className="text-sm text-white/50 mb-3">
          {dragOver ? "⬇ Drop scrolls here!" : "Drag & drop files here, or"}
        </p>
        <label className="inline-block cursor-pointer">
          <span className="font-pixel pixel-button bg-rpg-border text-white px-4 py-3 text-[10px] inline-block">
            {uploading ? "UPLOADING..." : "+ UPLOAD WORKSHEET"}
          </span>
          <input
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              onFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {error && <p className="mt-2 text-xs text-rpg-health">{error}</p>}

      {worksheets.length === 0 ? (
        <p className="mt-4 text-sm text-white/40 italic">No worksheets yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {worksheets.map((w) => (
            <li
              key={w.id}
              className="flex items-center gap-3 bg-black/30 border-2 border-rpg-border/30 p-3"
            >
              <span className="text-2xl">{iconFor(w.mime)}</span>
              <div className="flex-1 min-w-0">
                <a
                  href={w.dataUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block truncate text-sm text-rpg-accent hover:underline"
                  title={w.name}
                >
                  {w.name}
                </a>
                <div className="text-[10px] font-pixel text-white/40">
                  {fmtSize(w.size)} · {new Date(w.addedAt).toLocaleDateString()}
                </div>
              </div>
              <a href={w.dataUrl} download={w.name}>
                <PixelBtn size="sm" variant="ghost">GET</PixelBtn>
              </a>
              <PixelBtn
                size="sm"
                variant="danger"
                onClick={() => {
                  if (confirm(`Delete "${w.name}"?`)) actions.deleteWorksheet(subjectId, w.id);
                }}
              >
                DEL
              </PixelBtn>
            </li>
          ))}
        </ul>
      )}
    </PixelPanel>
  );
}
