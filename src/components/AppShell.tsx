import { Link, useLocation } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import mascotImg from "@/assets/mascot.png";
import { actions, useStore, useHydrated, unlockedRoutes } from "@/lib/store";
import { WorldMap } from "@/components/WorldMap";
import { LoginScreen } from "@/components/LoginScreen";

// Grouped into a JRPG-style menu so 11 destinations read as 4 short lists
// instead of one overwhelming column.
const navGroups = [
  {
    heading: "PLAN",
    items: [
      { to: "/", label: "DAILY QUESTS", icon: "◆" },
      { to: "/todo", label: "QUEST LOG", icon: "▲" },
      { to: "/timetable", label: "TIMETABLE", icon: "◈" },
    ],
  },
  {
    heading: "STUDY",
    items: [
      { to: "/subjects", label: "SKILL TREE", icon: "✦" },
      { to: "/focus", label: "FOCUS TIMER", icon: "◉" },
      { to: "/tutor", label: "WIZARD CHAT", icon: "✧" },
      { to: "/tools", label: "MATH TOOLS", icon: "√" },
      { to: "/boss", label: "BOSS ARENA", icon: "☠" },
    ],
  },
  {
    heading: "PROGRESS",
    items: [
      { to: "/stats", label: "STATS", icon: "▨" },
      { to: "/gradebook", label: "GRADEBOOK", icon: "❋" },
    ],
  },
  {
    heading: "GUILD",
    items: [
      { to: "/tavern", label: "TAVERN", icon: "♞" },
      { to: "/shop", label: "ITEM SHOP", icon: "◆" },
    ],
  },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  const [mapOpen, setMapOpen] = useState(false);

  // Close the map on navigation
  useEffect(() => {
    setMapOpen(false);
  }, [loc.pathname]);

  // Day / Night theme (persisted; applied pre-paint by a script in __root)
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  }, []);
  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    if (next === "light") document.documentElement.setAttribute("data-theme", "light");
    else document.documentElement.removeAttribute("data-theme");
    try {
      localStorage.setItem("focusu_theme", next);
    } catch {
      // ignore
    }
  }

  const { xp, gold, streak, playerName, cheatDaysLeft, equippedAvatar } = useStore((s) => ({
    xp: s.xp,
    gold: s.gold,
    streak: s.streak,
    playerName: s.playerName,
    cheatDaysLeft: s.cheatDaysLeft,
    equippedAvatar: s.equippedAvatar,
  }));

  const level = Math.floor(xp / 1000) + 1;
  const xpInLevel = xp % 1000;
  const pct = (xpInLevel / 1000) * 100;

  // Auth gate: show the login/title screen until the hero enters the realm.
  const hydrated = useHydrated();
  const loggedIn = useStore((s) => s.loggedIn);

  // --- Progressive nav: which areas are discovered ---
  const unlocked = useStore((s) => Array.from(unlockedRoutes(s)));
  const unlockedSet = new Set(unlocked);
  type NavItem = { to: string; label: string; icon: string };
  const flatNav: NavItem[] = navGroups.flatMap((g) =>
    g.items.map((i) => ({ to: i.to as string, label: i.label as string, icon: i.icon as string })),
  );
  const allRoutes: string[] = flatNav.map((i) => i.to);
  const labelByRoute: Record<string, string> = {};
  navGroups.forEach((g) => g.items.forEach((i) => (labelByRoute[i.to] = i.label)));
  const lockedCount = allRoutes.filter((r) => !unlockedSet.has(r)).length;

  // Visiting a page discovers it (and opening a subject reveals the study tools).
  useEffect(() => {
    const p = loc.pathname;
    const toUnlock: string[] = [];
    if (allRoutes.includes(p)) toUnlock.push(p);
    if (p.startsWith("/subjects/")) toUnlock.push("/tutor", "/tools");
    if (toUnlock.length) actions.markUnlocked(toUnlock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc.pathname]);

  // "New area unlocked!" toast when the discovered set grows.
  const unlockedKey = [...unlocked].sort().join(",");
  const prevUnlockedRef = useRef<string | null>(null);
  const [unlockToast, setUnlockToast] = useState<string[]>([]);
  useEffect(() => {
    if (prevUnlockedRef.current === null) {
      prevUnlockedRef.current = unlockedKey; // don't announce on first load
      return;
    }
    const prev = new Set(prevUnlockedRef.current.split(",").filter(Boolean));
    const added = unlockedKey.split(",").filter((r) => r && !prev.has(r));
    prevUnlockedRef.current = unlockedKey;
    const labels = added.map((r) => labelByRoute[r]).filter(Boolean);
    if (labels.length) {
      setUnlockToast(labels);
      const id = setTimeout(() => setUnlockToast([]), 4500);
      return () => clearTimeout(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unlockedKey]);

  // Avoid a flash of the login screen before localStorage hydrates.
  if (!hydrated) return <div className="min-h-screen" />;
  if (!loggedIn) return <LoginScreen />;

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
            <h1 className="font-pixel text-sm md:text-base mb-2 text-rpg-accent [text-shadow:3px_3px_0_var(--rpg-outline)]">
              FOCUS_U
            </h1>
            <div className="flex gap-4 items-center flex-wrap">
              <div className="w-40 md:w-52 h-6 rpg-panel relative overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 xp-bar-fill transition-all duration-700 ease-out"
                  style={{ width: `${pct}%` }}
                />
                <div className="absolute inset-0 hud-segments" />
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
          <button
            onClick={() => setMapOpen(true)}
            aria-label="Open world map"
            title="Open the world map"
            className="rpg-card px-4 py-3 flex flex-col items-center justify-center hover-lift press-down font-pixel text-[9px] text-rpg-accent"
          >
            <span className="text-lg leading-none">🗺</span>
            <span className="mt-1">MAP</span>
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle day or night theme"
            title="Toggle day / night"
            className="rpg-card px-4 py-3 flex flex-col items-center justify-center hover-lift press-down font-pixel text-[9px] text-rpg-accent"
          >
            <span className="text-lg leading-none">{theme === "dark" ? "☀" : "☾"}</span>
            <span className="mt-1">{theme === "dark" ? "DAY" : "NIGHT"}</span>
          </button>
          <div className="rpg-card px-4 py-3 flex flex-col items-center min-w-24 hover-lift">
            <span className="text-[9px] font-pixel text-rpg-accent mb-1">GOLD</span>
            <span className="text-xl font-semibold">{gold} ◆</span>
          </div>
          <div className="rpg-card px-4 py-3 flex flex-col items-center min-w-24 hover-lift">
            <span className="text-[9px] font-pixel text-rpg-accent mb-1">HERO</span>
            <span className="text-lg truncate max-w-24" title={equippedAvatar?.name}>
              {equippedAvatar ? `${equippedAvatar.icon} ` : ""}
              {playerName}
            </span>
          </div>
          <button
            onClick={() => {
              if (confirm("Leave the realm? Your progress stays saved on this device.")) actions.logout();
            }}
            aria-label="Log out"
            title="Log out"
            className="rpg-card px-3 py-3 flex flex-col items-center justify-center hover-lift press-down font-pixel text-[9px] text-rpg-accent"
          >
            <span className="text-lg leading-none">⎋</span>
            <span className="mt-1">EXIT</span>
          </button>
        </div>
      </header>

      {/* Compact quick-travel HUD: discovered places as icon pins.
          The immersive overworld lives behind the big MAP tile. */}
      <div className="max-w-5xl mx-auto px-4 md:px-8 mb-6">
        <div className="rpg-panel p-2 flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setMapOpen(true)}
            title="Open the world map"
            className="flex items-center gap-1 px-3 py-2 bg-rpg-border pixel-button hover:brightness-110 text-white font-pixel text-[9px]"
          >
            🗺 <span>MAP</span>
          </button>
          <span className="w-px h-6 bg-white/10 mx-1" />
          {flatNav
            .filter((n) => unlockedSet.has(n.to))
            .map((n) => {
              const active = loc.pathname === n.to || (n.to !== "/" && loc.pathname.startsWith(n.to));
              return (
                <Link
                  key={n.to}
                  to={n.to}
                  title={n.label}
                  aria-label={n.label}
                  className={
                    "size-9 flex items-center justify-center text-base press-down transition-transform duration-75 " +
                    (active
                      ? "bg-rpg-accent text-black shadow-[0_0_0_2px_var(--rpg-outline)]"
                      : "text-white/60 hover:text-white hover:bg-white/10")
                  }
                >
                  {n.icon}
                </Link>
              );
            })}
          {lockedCount > 0 && (
            <span className="ml-auto px-2 font-pixel text-[8px] text-white/30">🔒 {lockedCount}</span>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 md:px-8 pb-16">
        <main key={loc.pathname} className="space-y-8 animate-fade-in-up">
          {children}
        </main>
      </div>

      {mapOpen && (
        <WorldMap currentPath={loc.pathname} unlocked={unlockedSet} onClose={() => setMapOpen(false)} />
      )}

      {/* New-area-unlocked toast */}
      {unlockToast.length > 0 && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[70] animate-scale-in">
          <div className="rpg-card px-5 py-4 text-center">
            <div className="font-pixel text-[9px] text-rpg-accent mb-2">⚔ NEW AREA UNLOCKED</div>
            <div className="font-pixel text-[10px] text-rpg-xp">{unlockToast.join(" · ")}</div>
          </div>
        </div>
      )}

      <div className="fixed inset-0 scanline-overlay opacity-[0.18] z-50" />
    </div>
  );
}
