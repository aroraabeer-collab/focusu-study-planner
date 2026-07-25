import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel } from "@/components/PixelBtn";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/tools")({
  head: () => ({
    meta: [
      { title: "Math Tools — Desmos | FocusU" },
      { name: "description", content: "Graphing, scientific, and four-function calculators powered by Desmos." },
      { property: "og:title", content: "Math Tools — FocusU" },
      { property: "og:description", content: "Plot functions and crunch numbers without leaving your quest." },
    ],
  }),
  component: () => (
    <AppShell>
      <MathToolsPage />
    </AppShell>
  ),
});

// Load the Desmos API script once, shared across mounts.
let desmosPromise: Promise<any> | null = null;
function loadDesmos(): Promise<any> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  const w = window as unknown as { Desmos?: unknown };
  if (w.Desmos) return Promise.resolve(w.Desmos);
  if (desmosPromise) return desmosPromise;
  desmosPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    // Public Desmos demo API key (from their docs) — fine for study/demo use.
    s.src = "https://www.desmos.com/api/v1.11/calculator.js?apiKey=dcb31709b452b1cf9dc26972add0fda6";
    s.async = true;
    s.onload = () => resolve((window as unknown as { Desmos: unknown }).Desmos);
    s.onerror = () => reject(new Error("Failed to load Desmos"));
    document.head.appendChild(s);
  });
  return desmosPromise;
}

type Tool = "graphing" | "scientific" | "fourfunction";

const TOOLS: { id: Tool; label: string; icon: string }[] = [
  { id: "graphing", label: "GRAPHING", icon: "📈" },
  { id: "scientific", label: "SCIENTIFIC", icon: "🧮" },
  { id: "fourfunction", label: "BASIC", icon: "➗" },
];

const GRAPH_KEY = "focusu_desmos_graph";

function MathToolsPage() {
  const [tool, setTool] = useState<Tool>("graphing");
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const containerRef = useRef<HTMLDivElement>(null);
  const calcRef = useRef<{ destroy: () => void } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setStatus("loading");

    loadDesmos()
      .then((Desmos) => {
        if (cancelled || !containerRef.current) return;
        const el = containerRef.current;
        if (calcRef.current) {
          try {
            calcRef.current.destroy();
          } catch {
            // ignore
          }
          calcRef.current = null;
        }

        if (tool === "graphing") {
          const calc = Desmos.GraphingCalculator(el, { keypad: true, settingsMenu: true, expressions: true });
          // restore the last graph, and save on every change
          try {
            const saved = localStorage.getItem(GRAPH_KEY);
            if (saved) calc.setState(JSON.parse(saved));
          } catch {
            // ignore
          }
          calc.observeEvent("change", () => {
            try {
              localStorage.setItem(GRAPH_KEY, JSON.stringify(calc.getState()));
            } catch {
              // ignore
            }
          });
          calcRef.current = calc;
        } else if (tool === "scientific") {
          calcRef.current = Desmos.ScientificCalculator(el);
        } else {
          calcRef.current = Desmos.FourFunctionCalculator(el);
        }
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      if (calcRef.current) {
        try {
          calcRef.current.destroy();
        } catch {
          // ignore
        }
        calcRef.current = null;
      }
    };
  }, [tool]);

  function resetGraph() {
    try {
      localStorage.removeItem(GRAPH_KEY);
    } catch {
      // ignore
    }
    // reload the tool to get a clean slate
    setTool("scientific");
    setTimeout(() => setTool("graphing"), 0);
  }

  return (
    <>
      <PixelPanel title="MATH TOOLS">
        <p className="text-white/70">
          Cast calculations without leaving your quest. Graphs you plot are saved automatically.
        </p>
        <div className="mt-4 flex gap-2 flex-wrap">
          {TOOLS.map((t) => (
            <PixelBtn
              key={t.id}
              size="sm"
              variant={tool === t.id ? "accent" : "ghost"}
              onClick={() => setTool(t.id)}
            >
              {t.icon} {t.label}
            </PixelBtn>
          ))}
          {tool === "graphing" && (
            <PixelBtn size="sm" variant="danger" onClick={resetGraph}>
              CLEAR GRAPH
            </PixelBtn>
          )}
        </div>
      </PixelPanel>

      <section className="rpg-card p-2 md:p-3 relative">
        {status === "loading" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/40">
            <span className="font-pixel text-[10px] text-rpg-accent blink-caret">SUMMONING CALCULATOR...</span>
          </div>
        )}
        {status === "error" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/60 text-center p-4">
            <span className="font-pixel text-[10px] text-rpg-health">
              Couldn't reach Desmos. Check your connection and reload.
            </span>
          </div>
        )}
        {/* Desmos mounts here. It needs a sized container. */}
        <div
          ref={containerRef}
          className="w-full"
          style={{ height: "min(72vh, 640px)" }}
          aria-label="Desmos calculator"
        />
      </section>
    </>
  );
}
