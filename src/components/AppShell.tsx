import { Link, useLocation } from "@tanstack/react-router";
import mascotImg from "@/assets/mascot.png";
import { useStore } from "@/lib/store";

const nav = [
  { to: "/", label: "DAILY QUESTS", icon: "◆" },
  { to: "/subjects", label: "SKILL TREE", icon: "✦" },
  { to: "/todo", label: "QUEST LOG", icon: "▲" },
  { to: "/timetable", label: "TIMETABLE", icon: "◈" },
  { to: "/focus", label: "FOCUS TIMER", icon: "◉" },
  { to: "/stats", label: "STATS", icon: "▨" },
  { to: "/gradebook", label: "GRADEBOOK", icon: "❋" },
  { to: "/tutor", label: "WIZARD CHAT", icon: "✧" },
  { to: "/tavern", label: "TAVERN", icon: "♞" },
  { to: "/shop", label: "ITEM SHOP", icon: "◆" },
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
    <div className="min-h-screen text-white relative">
      <header className="max-w-6xl mx-auto p-4 md:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 animate-fade-in-up">
        <Link to="/" className="flex items-center gap-4 group">
          <div className="size-20 bg-gradient-to-br from-indigo-900 to-slate-900 pixel-border overflow-hidden shrink-0 animate-pulse-glow">
            <img
              src={mascotImg}
              alt="Mascot"
              width={80}
              height={80}
              className="w-full h-full object-cover animate-mascot-bob group-hover:scale-110 transition-transform"
            />
          </div>
          <div>
            <h1 className="font-pixel text-sm md:text-base mb-2 tracking-tighter bg-gradient-to-r from-white via-rpg-accent to-white bg-clip-text text-transparent">
              STUDY_SQUIRE
            </h1>
            <div className="flex gap-4 items-center flex-wrap">
              <div className="w-40 md:w-52 h-6 rpg-panel relative overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 xp-bar-fill transition-all duration-700 ease-out"
                  style={{ width: `${pct}%` }}
                />
                <span className="absolute inset-0 text-[10px] font-pixel flex items-center justify-center text-white drop-shadow-[1px_1px_0_rgba(0,0,0,1)]">
                  LVL {level} · {xpInLevel}/1000
                </span>
              </div>
              <span className="text-rpg-accent font-pixel text-[10px] animate-float">
                STREAK: {streak}🔥
              </span>
              {cheatDaysLeft > 0 && (
                <span className="text-rpg-mana font-pixel text-[10px]">SHIELD: {cheatDaysLeft}</span>
              )}
            </div>
          </div>
        </Link>

        <div className="flex gap-3 items-stretch">
          <div className="rpg-card px-4 py-3 flex flex-col items-center min-w-24 hover-lift">
            <span className="text-[9px] font-pixel text-rpg-accent mb-1">GOLD</span>
            <span className="text-xl font-semibold">{gold} ◆</span>
          </div>
          <div className="rpg-card px-4 py-3 flex flex-col items-center min-w-24 hover-lift">
            <span className="text-[9px] font-pixel text-rpg-accent mb-1">HERO</span>
            <span className="text-lg truncate max-w-24">{playerName}</span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 md:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 pb-16">
        <aside className="lg:col-span-3 space-y-1">
          <nav className="space-y-1 font-pixel text-[10px] stagger">
            {nav.map((n) => {
              const active = loc.pathname === n.to || (n.to !== "/" && loc.pathname.startsWith(n.to));
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  className={
                    "flex items-center gap-3 px-3 md:px-4 py-3 rounded-lg transition-all duration-200 press-down " +
                    (active
                      ? "bg-gradient-to-r from-rpg-border to-indigo-700 text-white shadow-[0_8px_20px_-8px_rgba(74,110,224,0.7)] translate-x-1"
                      : "text-white/70 hover:text-white hover:bg-white/5 hover:translate-x-1 border-l-2 border-transparent hover:border-rpg-accent")
                  }
                >
                  <span className={active ? "text-rpg-accent" : "text-white/40"}>{n.icon}</span>
                  <span>{n.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main key={loc.pathname} className="lg:col-span-9 space-y-8 animate-fade-in-up">
          {children}
        </main>
      </div>

      <div className="fixed inset-0 scanline-overlay opacity-10 z-50" />
    </div>
  );
}
