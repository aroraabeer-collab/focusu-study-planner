import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useState } from "react";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Item Shop — Rewards | Study Squire" },
      { name: "description", content: "Spend gold on cheat days, avatar skins, and reward tokens." },
      { property: "og:title", content: "Item Shop — Study Squire" },
      { property: "og:description", content: "Earn gold by studying — spend it on treats." },
    ],
  }),
  component: () => (
    <AppShell>
      <ShopPage />
    </AppShell>
  ),
});

const ITEMS = [
  { id: "cheat", name: "Streak Shield", price: 300, desc: "One missed day protected. Streak survives.", icon: "🛡️" },
  { id: "episode", name: "One Episode Token", price: 200, desc: "Permission to watch one episode guilt-free.", icon: "📺" },
  { id: "avatar-1", name: "Avatar: Neon Cadet", price: 500, desc: "A shiny palette swap for your hero.", icon: "🕹️" },
  { id: "avatar-2", name: "Avatar: Sage Robes", price: 800, desc: "Wizard drip for the intellectuals.", icon: "🧙" },
  { id: "snack", name: "Snack Voucher", price: 150, desc: "Redeemable at your kitchen.", icon: "🍪" },
  { id: "nap", name: "Power Nap Pass", price: 250, desc: "A guilt-free 20 min nap.", icon: "😴" },
];

function ShopPage() {
  const hydrated = useHydrated();
  const gold = useStore((s) => s.gold);
  const cheatDaysLeft = useStore((s) => s.cheatDaysLeft);
  const [receipt, setReceipt] = useState<string | null>(null);
  if (!hydrated) return null;

  function buy(item: (typeof ITEMS)[number]) {
    if (item.id === "cheat") {
      if (actions.addCheatDay()) setReceipt(`✓ ${item.name} acquired.`);
      else setReceipt("Not enough gold.");
      return;
    }
    if (actions.spendGold(item.price)) setReceipt(`✓ ${item.name} acquired. Enjoy, hero.`);
    else setReceipt("Not enough gold.");
  }

  return (
    <>
      <PixelPanel>
        <div className="flex justify-between items-center flex-wrap gap-3">
          <div>
            <h2 className="font-pixel text-sm">ITEM SHOP</h2>
            <p className="text-white/60 text-sm mt-1">Spend gold you earned by studying. No microtransactions.</p>
          </div>
          <div className="flex gap-2">
            <Badge tone="accent">GOLD: {gold} ◆</Badge>
            <Badge tone="xp">SHIELDS: {cheatDaysLeft}</Badge>
          </div>
        </div>
        {receipt && <div className="mt-3 p-3 bg-rpg-xp/10 border-l-4 border-rpg-xp">{receipt}</div>}
      </PixelPanel>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ITEMS.map((it) => (
          <div key={it.id} className="bg-rpg-card p-5 pixel-border border-b-4 border-r-4 border-black flex flex-col">
            <div className="text-5xl mb-3">{it.icon}</div>
            <h4 className="font-pixel text-[10px] mb-2">{it.name.toUpperCase()}</h4>
            <p className="text-sm text-white/70 flex-grow">{it.desc}</p>
            <div className="mt-4 flex items-center justify-between">
              <span className="font-pixel text-rpg-accent text-xs">{it.price} ◆</span>
              <PixelBtn size="sm" variant="accent" disabled={gold < it.price} onClick={() => buy(it)}>
                BUY
              </PixelBtn>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
