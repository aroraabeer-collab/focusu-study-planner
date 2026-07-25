import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel } from "@/components/PixelBtn";
import { useHydrated, useStore } from "@/lib/store";
import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { tutorChat } from "@/lib/ai.functions";

export const Route = createFileRoute("/tutor")({
  head: () => ({
    meta: [
      { title: "Wizard Chat — AI Tutor | FocusU" },
      { name: "description", content: "AI tutor that explains concepts, quizzes you, and uses your uploaded notes." },
      { property: "og:title", content: "Wizard Chat — FocusU" },
      { property: "og:description", content: "Ask the wizard anything. Powered by your saved study material." },
    ],
  }),
  component: () => (
    <AppShell>
      <TutorPage />
    </AppShell>
  ),
});

type Msg = { role: "user" | "assistant"; content: string };

function TutorPage() {
  const hydrated = useHydrated();
  const subjects = useStore((s) => s.subjects);
  const [subjectId, setSubjectId] = useState("");
  const [messages, setMessages] = useState<Msg[]>([
    { role: "assistant", content: "Greetings, apprentice. Pick a subject and ask me anything — I'll use your grimoire notes if you've saved any." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const call = useServerFn(tutorChat);
  const boxRef = useRef<HTMLDivElement>(null);

  if (!hydrated) return null;
  const sub = subjects.find((s) => s.id === subjectId);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    const next: Msg[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setBusy(true);
    try {
      const r = await call({
        data: {
          subject: sub?.name,
          material: sub?.notes,
          worksheets: sub?.worksheets
            ?.slice(0, 6)
            .map((w) => ({ name: w.name, mime: w.mime, dataUrl: w.dataUrl })),
          history: next,
        },
      });
      setMessages([...next, { role: "assistant", content: r.text }]);
      setTimeout(() => boxRef.current?.scrollTo({ top: 9e9, behavior: "smooth" }), 50);
    } catch {
      setMessages([...next, { role: "assistant", content: "The wizard's crystal ball is cloudy. Try again." }]);
    } finally {
      setBusy(false);
    }
  }

  const quick = ["Explain the core concept", "Give me 3 quiz questions", "Summarize my notes", "Where am I weakest?"];

  return (
    <PixelPanel title="WIZARD_CHAT">
      <div className="mb-4 flex gap-3 items-center flex-wrap">
        <label className="text-xs font-pixel">SUBJECT:</label>
        <select
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
          className="bg-black/40 border-2 border-rpg-border/30 p-2 font-mono"
        >
          <option value="">— none —</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.icon} {s.name}
            </option>
          ))}
        </select>
        {sub && (
          <span className="text-xs text-white/50">
            {sub.notes ? `${sub.notes.length} chars in grimoire` : "no notes saved"}
            {sub.worksheets?.length ? ` · 📎 ${sub.worksheets.length} worksheet(s) attached` : ""}
          </span>
        )}
      </div>

      <div ref={boxRef} className="bg-black/40 border-2 border-rpg-border/30 p-4 h-96 overflow-y-auto space-y-3">
        {messages.map((m, i) => (
          <div
            key={i}
            className={
              "p-3 border-l-4 whitespace-pre-wrap " +
              (m.role === "user"
                ? "bg-rpg-border/20 border-rpg-border ml-8"
                : "bg-rpg-xp/10 border-rpg-xp mr-8")
            }
          >
            <div className="text-[9px] font-pixel mb-1 opacity-60">{m.role === "user" ? "YOU" : "WIZARD"}</div>
            {m.content}
          </div>
        ))}
        {busy && <div className="text-white/50 text-sm">Wizard is scrying<span className="blink-caret">...</span></div>}
      </div>

      <div className="mt-3 flex gap-2 flex-wrap">
        {quick.map((q) => (
          <button
            key={q}
            onClick={() => setInput(q)}
            className="text-[9px] font-pixel px-3 py-2 bg-zinc-800 hover:bg-rpg-border"
          >
            {q.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="mt-3 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type your question..."
          className="flex-1 bg-black/40 border-2 border-rpg-border/30 focus:border-rpg-accent p-3 font-mono"
        />
        <PixelBtn variant="accent" onClick={send} disabled={busy || !input.trim()}>
          SEND
        </PixelBtn>
      </div>
    </PixelPanel>
  );
}
