import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelPanel, PixelBtn, PixelInput, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useState } from "react";

export const Route = createFileRoute("/subjects/")({
  head: () => ({
    meta: [
      { title: "Skill Tree — Subjects | Study Squire" },
      { name: "description", content: "Manage your subjects, upload notes, and mark your weakest skill." },
      { property: "og:title", content: "Skill Tree — Study Squire" },
      { property: "og:description", content: "Track subject levels and materials in your study RPG." },
    ],
  }),
  component: () => (
    <AppShell>
      <SubjectsPage />
    </AppShell>
  ),
});

function SubjectsPage() {
  const hydrated = useHydrated();
  const subjects = useStore((s) => s.subjects);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("📘");

  if (!hydrated) return null;

  return (
    <>
      <PixelPanel title="WORLD MAP — SUBJECTS">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {subjects.map((sub) => {
            const pct = (sub.xp / (sub.level * 100)) * 100;
            return (
              <Link
                key={sub.id}
                to="/subjects/$id"
                params={{ id: sub.id }}
                className="bg-rpg-card p-5 pixel-border border-b-4 border-r-4 border-black relative group hover:-translate-y-1 transition-transform"
              >
                {sub.weakest && (
                  <div className="absolute -top-2 -right-2">
                    <Badge tone="danger">WEAKEST</Badge>
                  </div>
                )}
                <div className="text-4xl mb-3">{sub.icon}</div>
                <h4 className="font-pixel text-[10px] mb-2 truncate">{sub.name.toUpperCase()}</h4>
                <div className="h-2 bg-black w-full">
                  <div
                    className="h-full transition-all"
                    style={{ width: `${Math.min(100, pct)}%`, background: sub.color }}
                  />
                </div>
                <div className="flex justify-between mt-3 text-sm text-white/60">
                  <span>LVL {sub.level}</span>
                  <span>
                    {sub.xp}/{sub.level * 100} XP
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </PixelPanel>

      <PixelPanel title="RECRUIT SUBJECT">
        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-40">
            <label className="block text-xs font-pixel mb-2">NAME</label>
            <PixelInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Physics" />
          </div>
          <div className="w-24">
            <label className="block text-xs font-pixel mb-2">ICON</label>
            <PixelInput value={icon} onChange={(e) => setIcon(e.target.value)} maxLength={2} />
          </div>
          <PixelBtn
            variant="accent"
            onClick={() => {
              if (!name.trim()) return;
              actions.addSubject(name.trim(), icon, randomColor());
              setName("");
              setIcon("📘");
            }}
          >
            ADD TO PARTY
          </PixelBtn>
        </div>
      </PixelPanel>
    </>
  );
}

function randomColor() {
  const palette = ["#ff4747", "#a7f070", "#0099db", "#ffcd75", "#e14fff", "#7fceff"];
  return palette[Math.floor(Math.random() * palette.length)];
}
