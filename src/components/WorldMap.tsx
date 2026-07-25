import { Link } from "@tanstack/react-router";

// Coordinates are percentages (0–100) of the map surface, both axes, so the
// HTML pins and the stretched SVG landmasses share one system.
const LOCATIONS = [
  // Westreach — the planning coast
  { to: "/", label: "Home Keep", icon: "🏰", x: 13, y: 26 },
  { to: "/todo", label: "Quest Log", icon: "📜", x: 25, y: 44 },
  { to: "/timetable", label: "Timetable", icon: "🗓️", x: 14, y: 62 },
  // Arcanum — the central isle of study
  { to: "/subjects", label: "Skill Tree", icon: "🌳", x: 46, y: 20 },
  { to: "/focus", label: "Focus Spring", icon: "⏳", x: 57, y: 34 },
  { to: "/tutor", label: "Wizard Tower", icon: "🧙", x: 42, y: 52 },
  { to: "/tools", label: "Math Forge", icon: "📐", x: 58, y: 60 },
  { to: "/boss", label: "Boss Arena", icon: "🐉", x: 49, y: 78 },
  // Highwatch — the northern watchlands
  { to: "/stats", label: "Watchtower", icon: "📊", x: 81, y: 22 },
  { to: "/gradebook", label: "Hall of Deeds", icon: "📓", x: 90, y: 40 },
  // Guildshore — the southern port
  { to: "/tavern", label: "The Tavern", icon: "🍺", x: 77, y: 64 },
  { to: "/shop", label: "Item Shop", icon: "🛒", x: 90, y: 80 },
] as const;

// Rough island coastlines (one per region) in the 0–100 space.
const LANDMASSES = [
  "M8,30 C6,19 17,12 25,15 C33,17 34,25 32,33 C35,45 31,58 24,64 C15,71 8,60 7,48 C6,40 9,38 8,30 Z",
  "M45,12 C56,9 63,16 60,26 C65,37 60,45 58,53 C61,65 54,76 48,80 C41,84 37,73 40,62 C35,52 40,44 40,35 C38,25 39,15 45,12 Z",
  "M74,13 C83,7 95,10 97,20 C99,29 92,39 84,43 C75,47 69,38 69,29 C69,21 69,17 74,13 Z",
  "M76,55 C86,50 97,57 96,67 C97,78 90,88 82,87 C73,87 69,79 69,70 C69,61 69,59 76,55 Z",
];

// Dashed sailing routes between key ports.
const ROUTES: [number, number][][] = [
  [
    [13, 26],
    [25, 44],
    [14, 62],
  ],
  [
    [25, 44],
    [46, 20],
    [57, 34],
    [42, 52],
    [58, 60],
    [49, 78],
  ],
  [
    [57, 34],
    [81, 22],
    [90, 40],
  ],
  [
    [90, 40],
    [77, 64],
    [90, 80],
  ],
];

// Little mountain / tree marks scattered for cartographic texture.
const DECOR: { x: number; y: number; kind: "mtn" | "tree" }[] = [
  { x: 20, y: 34, kind: "mtn" },
  { x: 30, y: 54, kind: "tree" },
  { x: 50, y: 40, kind: "mtn" },
  { x: 52, y: 66, kind: "tree" },
  { x: 44, y: 30, kind: "tree" },
  { x: 86, y: 30, kind: "mtn" },
  { x: 84, y: 72, kind: "tree" },
];

const INK = "#4a3418";
const INK_SOFT = "#7a5c33";

export function WorldMap({
  currentPath,
  unlocked,
  onClose,
}: {
  currentPath: string;
  unlocked: Set<string>;
  onClose: () => void;
}) {
  const lockedCount = LOCATIONS.filter((l) => !unlocked.has(l.to)).length;

  return (
    <div className="fixed inset-0 z-[80] bg-black/85 flex items-center justify-center p-3 md:p-6 animate-fade-in-up">
      <div
        className="relative w-full max-w-5xl max-h-[94vh] overflow-auto p-5 md:p-7"
        style={{
          backgroundColor: "#e7d4a8",
          backgroundImage:
            "radial-gradient(120% 120% at 50% 0%, rgba(0,0,0,0) 55%, rgba(74,52,24,0.28) 100%)," +
            "radial-gradient(70% 60% at 20% 20%, rgba(120,90,45,0.14), transparent 60%)," +
            "radial-gradient(60% 60% at 85% 85%, rgba(120,90,45,0.16), transparent 60%)",
          boxShadow:
            "0 0 0 2px #7a5c33, 0 0 0 5px #4a3418, 0 0 0 7px #7a5c33, 0 24px 60px -12px rgba(0,0,0,0.8), inset 0 0 120px rgba(74,52,24,0.35)",
          color: INK,
        }}
      >
        {/* Corner flourishes */}
        {["top-2 left-3", "top-2 right-3", "bottom-2 left-3", "bottom-2 right-3"].map((pos) => (
          <span key={pos} className={`absolute ${pos} font-codex text-xl opacity-60 select-none`} style={{ color: INK_SOFT }}>
            ❦
          </span>
        ))}

        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-blackletter text-2xl md:text-3xl leading-none" style={{ color: INK }}>
              Realm of FocusU
            </h2>
            <p className="font-codex italic text-sm" style={{ color: INK_SOFT }}>
              a chart of thy scholarly quest
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close map"
            className="font-blackletter text-lg px-3 py-1 hover:brightness-95"
            style={{ color: INK, backgroundColor: "#dcc79c", boxShadow: `0 0 0 2px ${INK}` }}
          >
            ✕ close
          </button>
        </div>

        {/* Map surface */}
        <div
          className="relative w-full overflow-hidden"
          style={{
            height: "min(66vh, 580px)",
            boxShadow: `inset 0 0 0 1px ${INK_SOFT}, inset 0 0 80px rgba(74,52,24,0.3)`,
          }}
        >
          {/* Landmasses, routes, sea lines, decor */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            {/* faint graticule (lat/long) */}
            {[20, 40, 60, 80].map((v) => (
              <g key={v}>
                <line x1={v} y1="0" x2={v} y2="100" stroke={INK_SOFT} strokeWidth="0.15" opacity="0.25" vectorEffect="non-scaling-stroke" />
                <line x1="0" y1={v} x2="100" y2={v} stroke={INK_SOFT} strokeWidth="0.15" opacity="0.25" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
            {/* sea wave hints */}
            {[10, 32, 90].map((y, i) => (
              <path
                key={i}
                d={`M2,${y} q3,-2 6,0 t6,0 t6,0 t6,0`}
                fill="none"
                stroke={INK_SOFT}
                strokeWidth="0.2"
                opacity="0.3"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {/* islands: filled with a double coastline */}
            {LANDMASSES.map((d, i) => (
              <g key={i}>
                <path d={d} fill="rgba(150,116,60,0.20)" stroke={INK_SOFT} strokeWidth="1.4" vectorEffect="non-scaling-stroke" opacity="0.5" />
                <path d={d} fill="none" stroke={INK} strokeWidth="0.7" vectorEffect="non-scaling-stroke" />
              </g>
            ))}
            {/* sailing routes */}
            {ROUTES.map((path, i) => (
              <polyline
                key={i}
                points={path.map(([x, y]) => `${x},${y}`).join(" ")}
                fill="none"
                stroke={INK}
                strokeWidth="0.5"
                strokeDasharray="1.2 1.6"
                opacity="0.55"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {/* mountains & trees */}
            {DECOR.map((d, i) =>
              d.kind === "mtn" ? (
                <path
                  key={i}
                  d={`M${d.x - 2},${d.y + 1.5} L${d.x},${d.y - 2} L${d.x + 2},${d.y + 1.5} Z`}
                  fill="none"
                  stroke={INK}
                  strokeWidth="0.5"
                  vectorEffect="non-scaling-stroke"
                  opacity="0.6"
                />
              ) : (
                <g key={i} opacity="0.6">
                  <line x1={d.x} y1={d.y + 2} x2={d.x} y2={d.y - 1} stroke={INK} strokeWidth="0.4" vectorEffect="non-scaling-stroke" />
                  <circle cx={d.x} cy={d.y - 1.5} r="1.4" fill="none" stroke={INK} strokeWidth="0.4" vectorEffect="non-scaling-stroke" />
                </g>
              ),
            )}
          </svg>

          {/* Compass rose (own square SVG so it doesn't stretch) */}
          <svg className="absolute" style={{ right: "3%", bottom: "6%", width: 84, height: 84, opacity: 0.75 }} viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="46" fill="none" stroke={INK} strokeWidth="1.5" />
            <circle cx="50" cy="50" r="34" fill="none" stroke={INK_SOFT} strokeWidth="1" />
            <polygon points="50,6 57,50 50,50" fill={INK} />
            <polygon points="50,94 43,50 50,50" fill={INK_SOFT} />
            <polygon points="6,50 50,43 50,50" fill={INK_SOFT} />
            <polygon points="94,50 50,57 50,50" fill={INK_SOFT} />
            <text x="50" y="16" textAnchor="middle" fontSize="12" fill={INK} className="font-blackletter">N</text>
          </svg>

          {/* Location seals */}
          {LOCATIONS.map((loc) => {
            const isUnlocked = unlocked.has(loc.to);
            const isHere = currentPath === loc.to || (loc.to !== "/" && currentPath.startsWith(loc.to));

            if (!isUnlocked) {
              return (
                <div
                  key={loc.to}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 select-none"
                  style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
                  title="Terra incognita — explore to chart this land"
                >
                  <div
                    className="size-10 md:size-11 flex items-center justify-center text-lg"
                    style={{ color: "rgba(74,52,24,0.4)", background: "rgba(74,52,24,0.12)", boxShadow: `inset 0 0 0 1px ${INK_SOFT}` }}
                  >
                    ?
                  </div>
                  <span className="font-codex italic text-[11px]" style={{ color: "rgba(74,52,24,0.45)" }}>
                    terra incognita
                  </span>
                </div>
              );
            }

            return (
              <Link
                key={loc.to}
                to={loc.to}
                onClick={onClose}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 group"
                style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
              >
                {isHere && (
                  <span className="font-codex italic text-[11px] leading-none mb-0.5" style={{ color: "#8a2b1f" }}>
                    ✦ you are here
                  </span>
                )}
                <div
                  className="size-10 md:size-11 flex items-center justify-center text-xl transition-transform duration-100 group-hover:-translate-y-0.5"
                  style={{
                    background: isHere ? "#8a2b1f" : "#efe0bd",
                    boxShadow: isHere
                      ? `0 0 0 2px ${INK}, 0 0 12px 2px rgba(138,43,31,0.5)`
                      : `0 0 0 2px ${INK}, 0 2px 0 2px rgba(74,52,24,0.4)`,
                    borderRadius: "50%",
                  }}
                >
                  {loc.icon}
                </div>
                <span
                  className="font-codex text-[12px] leading-tight px-1 whitespace-nowrap group-hover:font-bold"
                  style={{ color: INK, background: "rgba(231,212,168,0.85)" }}
                >
                  {loc.label}
                </span>
              </Link>
            );
          })}
        </div>

        <p className="mt-3 font-codex italic text-sm flex items-center gap-2" style={{ color: INK_SOFT }}>
          <span>🧭</span>
          <span>
            Press a seal to journey there.
            {lockedCount > 0
              ? ` ${lockedCount} land${lockedCount === 1 ? "" : "s"} yet uncharted — venture forth to reveal them.`
              : " All lands charted, hero."}
          </span>
        </p>
      </div>
    </div>
  );
}
