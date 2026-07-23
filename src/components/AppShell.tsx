import { Link, useLocation } from "@tanstack/react-router";
import mascotImg from "@/assets/mascot.png";
import { useStore } from "@/lib/store";

const nav = [
  { to: "/", label: "DAILY QUESTS" },
  { to: "/subjects", label: "SKILL TREE" },
  { to: "/todo", label: "QUEST LOG" },
  { to: "/timetable", label: "TIMETABLE" },
  { to: "/focus", label: "FOCUS TIMER" },
  { to: "/stats", label: "STATS" },
  { to: "/gradebook", label: "GRADEBOOK" },
  { to: "/tutor", label: "WIZARD CHAT" },
  { to: "/tavern", label: "TAVERN" },
  { to: "/shop", label: "ITEM SHOP" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  const { xp, gold, streak, playerName, cheatDaysLeft } = useStore((s) => ({
    xp: s.xp,
    gold: s.gold,
    streak: s.streak,
    playerName: s.playerName,
    cheatDaysLeft: s.cheatDaysLeft,
  }));

  const level = Math.floor(xp / 1000) + 1;
  const xpInLevel = xp % 1000;
  const pct = (xpInLevel / 1000) * 100;

  return (
    <div className="min-h-screen bg-rpg-bg text-white relative">
      <header className="max-w-6xl mx-auto p-4 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <Link to="/" className="flex items-center gap-4">
          <div className="size-20 bg-zinc-900 pixel-border overflow-hidden shrink-0">
            <img src={mascotImg} alt="Mascot" width={80} height={80} className="w-full h-full object-cover animate-mascot-bob" />
          </div>
          <div>
            <h1 className="font-pixel text-sm md:text-base mb-2 tracking-tighter">STUDY_SQUIRE v1.0</h1>
            <div className="flex gap-4 items-center flex-wrap">
              <div className="w-40 md:w-48 h-6 bg-black border-2 border-zinc-700 relative overflow-hidden">
                <div className="absolute inset-y-0 left-0 bg-rpg-xp transition-all" style={{ width: `${pct}%` }} />
                <span className="absolute inset-0 text-[10px] font-pixel flex items-center justify-center text-white drop-shadow-[1px_1px_0_rgba(0,0,0,1)]">
                  LVL {level}
                </span>
              </div>
              <span className="text-rpg-accent font-pixel text-[10px]">STREAK: {streak}🔥</span>
              {cheatDaysLeft > 0 && (
                <span className="text-rpg-mana font-pixel text-[10px]">SHIELD: {cheatDaysLeft}</span>
              )}
            </div>
          </div>
        </Link>

        <div className="flex gap-3 items-stretch">
          <div className="bg-rpg-card p-3 pixel-border flex flex-col items-center min-w-24">
            <span className="text-[9px] font-pixel text-rpg-accent mb-1">GOLD</span>
            <span className="text-xl">{gold} ◆</span>
          </div>
          <div className="bg-rpg-card p-3 pixel-border flex flex-col items-center min-w-24">
            <span className="text-[9px] font-pixel text-rpg-accent mb-1">HERO</span>
            <span className="text-lg truncate max-w-24">{playerName}</span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 pb-16">
        <aside className="lg:col-span-3 space-y-2">
          <nav className="space-y-2 font-pixel text-[10px]">
            {nav.map((n) => {
              const active = loc.pathname === n.to || (n.to !== "/" && loc.pathname.startsWith(n.to));
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={
                    "block p-3 md:p-4 transition-colors " +
                    (active
                      ? "bg-rpg-border text-white pixel-button"
                      : "hover:bg-white/5 border-l-4 border-transparent hover:border-rpg-border")
                  }
                >
                  {n.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 space-y-8">{children}</main>
      </div>

      <div className="fixed inset-0 scanline-overlay opacity-15 z-50" />
    </div>
  );
}
