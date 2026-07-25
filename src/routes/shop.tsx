import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { PixelBtn, PixelPanel, Badge } from "@/components/PixelBtn";
import { actions, useHydrated, useStore } from "@/lib/store";
import { useState } from "react";

export const Route = createFileRoute("/shop")({
  head: () => ({
    meta: [
      { title: "Item Shop — Rewards | FocusU" },
      { name: "description", content: "Spend gold on cheat days, avatar skins, and reward tokens." },
      { property: "og:title", content: "Item Shop — FocusU" },
      { property: "og:description", content: "Earn gold by studying — spend it on treats." },
    ],
  }),
  component: () => (
    <AppShell>
      <ShopPage />
    </AppShell>
  ),
});

type Item = {
  id: string;
  name: string;
  price: number;
  desc: string;
  icon: string;
  kind: "shield" | "avatar" | "consumable";
  redeemText?: string;
};

const ITEMS: Item[] = [
  { id: "cheat", name: "Streak Shield", price: 300, desc: "One missed day protected. Streak survives.", icon: "🛡️", kind: "shield" },
  { id: "episode", name: "One Episode Token", price: 200, desc: "Permission to watch one episode guilt-free.", icon: "📺", kind: "consumable", redeemText: "Episode unlocked. Enjoy it guilt-free, hero." },
  { id: "avatar-1", name: "Avatar: Neon Cadet", price: 500, desc: "A shiny palette swap for your hero.", icon: "🕹️", kind: "avatar" },
  { id: "avatar-2", name: "Avatar: Sage Robes", price: 800, desc: "Wizard drip for the intellectuals.", icon: "🧙", kind: "avatar" },
  { id: "snack", name: "Snack Voucher", price: 150, desc: "Redeemable at your kitchen.", icon: "🍪", kind: "consumable", redeemText: "Snack voucher redeemed. To the kitchen!" },
  { id: "nap", name: "Power Nap Pass", price: 250, desc: "A guilt-free 20 min nap.", icon: "😴", kind: "consumable", redeemText: "Nap pass redeemed. 20 minutes. Not a minute more." },
];

function ShopPage() {
  const hydrated = useHydrated();
  const gold = useStore((s) => s.gold);
  const cheatDaysLeft = useStore((s) => s.cheatDaysLeft);
  const inventory = useStore((s) => s.inventory);
  const equippedAvatar = useStore((s) => s.equippedAvatar);
  const [receipt, setReceipt] = useState<string | null>(null);
  if (!hydrated) return null;

  function buy(item: Item) {
    if (item.kind === "shield") {
      if (actions.addCheatDay()) setReceipt(`✓ ${item.name} acquired. Streak protected.`);
      else setReceipt("Not enough gold.");
      return;
    }
    if (item.kind === "avatar" && (inventory[item.id] ?? 0) > 0) {
      setReceipt("Already owned — equip it below.");
      return;
    }
    if (actions.buyItem(item.id, item.price)) setReceipt(`✓ ${item.name} added to your inventory.`);
    else setReceipt("Not enough gold.");
  }

  function redeem(item: Item) {
    if (actions.consumeItem(item.id)) setReceipt(`✓ ${item.redeemText ?? `${item.name} redeemed.`}`);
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
        {ITEMS.map((it) => {
          const owned = it.kind === "shield" ? cheatDaysLeft : (inventory[it.id] ?? 0);
          const isEquipped = equippedAvatar?.id === it.id;
          const avatarOwned = it.kind === "avatar" && owned > 0;
          return (
            <div key={it.id} className="rpg-card p-5 flex flex-col hover-lift">
              <div className="flex items-start justify-between">
                <div className="text-5xl mb-3">{it.icon}</div>
                {owned > 0 && <Badge tone="xp">{it.kind === "avatar" ? (isEquipped ? "EQUIPPED" : "OWNED") : `x${owned}`}</Badge>}
              </div>
              <h4 className="font-pixel text-[10px] mb-2">{it.name.toUpperCase()}</h4>
              <p className="text-sm text-white/70 flex-grow">{it.desc}</p>
              <div className="mt-4 flex items-center justify-between gap-2">
                <span className="font-pixel text-rpg-accent text-xs">{it.price} ◆</span>
                <div className="flex gap-2">
                  {it.kind === "consumable" && owned > 0 && (
                    <PixelBtn size="sm" onClick={() => redeem(it)}>
                      USE
                    </PixelBtn>
                  )}
                  {avatarOwned ? (
                    <PixelBtn
                      size="sm"
                      variant="accent"
                      disabled={isEquipped}
                      onClick={() => actions.equipAvatar({ id: it.id, icon: it.icon, name: it.name })}
                    >
                      {isEquipped ? "WORN" : "EQUIP"}
                    </PixelBtn>
                  ) : (
                    <PixelBtn size="sm" variant="accent" disabled={gold < it.price} onClick={() => buy(it)}>
                      BUY
                    </PixelBtn>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
