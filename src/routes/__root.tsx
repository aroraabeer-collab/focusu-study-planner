import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-rpg-bg px-4">
      <div className="max-w-md text-center space-y-4">
        <h1 className="font-pixel text-6xl text-rpg-accent">404</h1>
        <h2 className="font-pixel text-sm text-white">QUEST NOT FOUND</h2>
        <p className="text-white/60">This map has no such location, hero.</p>
        <Link
          to="/"
          className="inline-block font-pixel text-[10px] px-4 py-3 bg-rpg-border pixel-button hover:brightness-110"
        >
          RETURN TO GUILD
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-rpg-bg px-4">
      <div className="max-w-md text-center space-y-4">
        <h1 className="font-pixel text-sm text-rpg-health">A WILD BUG APPEARED</h1>
        <p className="text-white/60 text-sm">The dungeon glitched. Try again.</p>
        <div className="flex justify-center gap-2">
          <button
            onClick={() => { router.invalidate(); reset(); }}
            className="font-pixel text-[10px] px-4 py-3 bg-rpg-accent text-black pixel-button"
          >
            RETRY
          </button>
          <a href="/" className="font-pixel text-[10px] px-4 py-3 bg-zinc-800 text-white pixel-button">
            HOME
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "FocusU — AI Study Quest Log" },
      { name: "description", content: "A gamified pixel-retro AI study planner. Focus, plan, and level up your grades." },
      { name: "author", content: "FocusU" },
      { property: "og:title", content: "FocusU — AI Study Quest Log" },
      { property: "og:description", content: "A gamified pixel-retro AI study planner." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IM+Fell+English:ital@0;1&family=Pirata+One&family=Press+Start+2P&family=VT323&family=Inter:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        {/* Apply saved theme before paint to avoid a flash of the wrong theme */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var t=localStorage.getItem('focusu_theme');if(t==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}})();",
          }}
        />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
    </QueryClientProvider>
  );
}
