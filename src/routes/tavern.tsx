import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelInput, PixelPanel, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/tavern")({
  head: () => ({
    meta: [
      { title: "Tavern — Group Study | Study Squire" },
      { name: "description", content: "Create or join local group-study rooms and focus together." },
      { property: "og:title", content: "Tavern — Study Squire" },
      { property: "og:description", content: "Group focus rooms with retro RPG vibes." },
    ],
  }),
  component: () => (
    <AppShell>
      <TavernPage />
    </AppShell>
  ),
});

function TavernPage() {
  const hydrated = useHydrated();
  const rooms = useStore((s) => s.rooms);
  const playerName = useStore((s) => s.playerName);
  const [roomName, setRoomName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!hydrated) return null;

  return (
    <>
      <PixelPanel title="OPEN A NEW TAVERN ROOM">
        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-40">
            <label className="block text-xs font-pixel mb-2">ROOM NAME</label>
            <PixelInput value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="e.g. Finals Guild" />
          </div>
          <PixelBtn
            variant="accent"
            disabled={!roomName.trim()}
            onClick={() => {
              const code = actions.createRoom(roomName.trim());
              alert(`Room created. Share code: ${code}`);
              setRoomName("");
            }}
          >
            CREATE ROOM
          </PixelBtn>
        </div>
        <p className="text-sm text-white/50 mt-3">
          Rooms are stored locally on this device. Party mode is a shared timer view — great for demo & couch coop.
        </p>
      </PixelPanel>

      <PixelPanel title="JOIN A ROOM">
        <div className="flex gap-3 flex-wrap items-end">
          <div className="flex-1 min-w-32">
            <label className="block text-xs font-pixel mb-2">CODE</label>
            <PixelInput value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())} maxLength={4} placeholder="ABCD" />
          </div>
          <div className="flex-1 min-w-32">
            <label className="block text-xs font-pixel mb-2">YOUR NAME</label>
            <PixelInput value={joinName} onChange={(e) => setJoinName(e.target.value)} placeholder={playerName} />
          </div>
          <PixelBtn
            variant="primary"
            disabled={joinCode.length < 4}
            onClick={() => {
              actions.joinRoom(joinCode, joinName.trim() || playerName);
              setJoinCode("");
              setJoinName("");
            }}
          >
            JOIN
          </PixelBtn>
        </div>
      </PixelPanel>

      {rooms.map((room) => (
        <PixelPanel key={room.id} title={`${room.name.toUpperCase()} — ${room.code}`}>
          <div className="mb-4 p-3 bg-black/30 border border-white/10">
            <div className="text-xs font-pixel mb-2 text-rpg-mana">GOOGLE MEET LINK</div>
            {room.meetUrl ? (
              <div className="flex items-center gap-2 flex-wrap">
                <a
                  href={room.meetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex-1 min-w-0 truncate text-rpg-xp hover:underline text-sm"
                >
                  {room.meetUrl}
                </a>
                <PixelBtn size="sm" variant="accent" onClick={() => window.open(room.meetUrl, "_blank")}>
                  JOIN MEET
                </PixelBtn>
                <PixelBtn
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(room.meetUrl!);
                  }}
                >
                  COPY
                </PixelBtn>
                <PixelBtn size="sm" variant="danger" onClick={() => actions.setRoomMeetUrl(room.id, "")}>
                  CLEAR
                </PixelBtn>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs text-white/60">
                  Click below to open Google Meet in a new tab, start a meeting, then paste the link here so your party can join.
                </p>
                <div className="flex gap-2 flex-wrap">
                  <PixelBtn
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      window.open("https://meet.google.com/new", "_blank");
                      setTimeout(() => {
                        const url = window.prompt("Paste the Google Meet link:");
                        if (url && url.trim()) actions.setRoomMeetUrl(room.id, url.trim());
                      }, 500);
                    }}
                  >
                    + CREATE MEET
                  </PixelBtn>
                  <PixelBtn
                    size="sm"
                    onClick={() => {
                      const url = window.prompt("Paste an existing Google Meet link:");
                      if (url && url.trim()) actions.setRoomMeetUrl(room.id, url.trim());
                    }}
                  >
                    PASTE EXISTING
                  </PixelBtn>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {room.members.map((m) => {
              const remain = m.focusUntil ? Math.max(0, Math.floor((m.focusUntil - now) / 1000)) : 0;
              const mm = String(Math.floor(remain / 60)).padStart(2, "0");
              const ss = String(remain % 60).padStart(2, "0");
              const active = remain > 0;
              return (
                <div key={m.id} className="bg-black/30 p-3 border border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={"size-3 " + (active ? "bg-rpg-xp animate-pulse" : "bg-white/30")} />
                    <span className="text-lg">{m.name}</span>
                    {active && <Badge tone="xp">FOCUSED</Badge>}
                  </div>
                  <div className="flex items-center gap-3">
                    {active && <span className="font-pixel text-rpg-mana">{mm}:{ss}</span>}
                    {!active && (
                      <div className="flex gap-1">
                        {[15, 25, 45].map((min) => (
                          <button
                            key={min}
                            onClick={() => actions.setMemberFocus(room.id, m.id, min)}
                            className="font-pixel text-[8px] px-2 py-1 bg-zinc-800 hover:bg-rpg-border"
                          >
                            {min}m
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex justify-end">
            <PixelBtn size="sm" variant="danger" onClick={() => actions.deleteRoom(room.id)}>
              CLOSE ROOM
            </PixelBtn>
          </div>
        </PixelPanel>
      ))}

      {rooms.length === 0 && (
        <p className="text-white/50 text-center">No rooms open. Create one to start a party.</p>
      )}
    </>
  );
}
