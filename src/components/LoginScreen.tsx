import { useState } from "react";
import { actions } from "@/lib/store";
import { createAccount, getAccount, isValidEmail, verify } from "@/lib/auth";
import mascotImg from "@/assets/mascot.png";

const CLASSES = [
  { id: "scholar", icon: "🧙", name: "Scholar", blurb: "Masters knowledge and AI counsel." },
  { id: "warrior", icon: "⚔️", name: "Warrior", blurb: "Crushes exam bosses head-on." },
  { id: "ranger", icon: "🏹", name: "Ranger", blurb: "Swift, consistent, never misses a day." },
];

export function LoginScreen() {
  const existing = getAccount();
  const [mode, setMode] = useState<"login" | "signup">(existing ? "login" : "signup");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [pass, setPass] = useState("");
  const [name, setName] = useState("");
  const [cls, setCls] = useState<(typeof CLASSES)[number]>(CLASSES[0]);
  const [error, setError] = useState<string | null>(null);

  function submit() {
    setError(null);
    if (!isValidEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    if (pass.length < 4) {
      setError("Password must be at least 4 characters.");
      return;
    }

    if (mode === "signup") {
      if (!name.trim()) {
        setError("Choose a hero name.");
        return;
      }
      const avatar = { id: `class-${cls.id}`, icon: cls.icon, name: `${cls.name} Class` };
      createAccount({ email, pass, name: name.trim(), heroClass: cls.name, avatar });
      actions.login(name.trim(), cls.name, avatar, email.trim().toLowerCase());
    } else {
      const account = verify(email, pass);
      if (!account) {
        setError(getAccount() ? "Wrong email or password." : "No account found — sign up first.");
        return;
      }
      actions.login(account.name, account.heroClass, account.avatar, account.email);
    }
  }

  const inputCls =
    "w-full bg-black/40 border-2 border-rpg-border/40 focus:border-rpg-accent outline-none p-3 font-mono text-base";

  return (
    <div className="min-h-screen relative flex items-center justify-center p-4 text-white">
      <div className="fixed inset-0 scanline-overlay opacity-[0.18] z-50 pointer-events-none" />

      <div className="rpg-card w-full max-w-md p-6 md:p-8 relative animate-scale-in">
        {/* Title */}
        <div className="text-center mb-6">
          <img
            src={mascotImg}
            alt="Emberling"
            width={72}
            height={72}
            className="size-16 mx-auto mb-4 pixel-border bg-black/30 animate-mascot-bob"
          />
          <h1 className="font-pixel text-xl md:text-2xl text-rpg-accent [text-shadow:3px_3px_0_var(--rpg-outline)]">
            FOCUS_U
          </h1>
          <p className="font-pixel text-[8px] text-white/60 mt-3 tracking-widest">AI STUDY QUEST</p>
        </div>

        {/* Mode tabs */}
        <div className="flex mb-5 shadow-[0_0_0_2px_var(--rpg-outline)]">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setError(null);
              }}
              className={
                "flex-1 py-3 font-pixel text-[9px] transition-colors " +
                (mode === m ? "bg-rpg-border text-white" : "bg-black/30 text-white/50 hover:text-white")
              }
            >
              {m === "login" ? "LOG IN" : "SIGN UP"}
            </button>
          ))}
        </div>

        {/* Email */}
        <label className="block font-pixel text-[9px] text-rpg-accent mb-2">EMAIL</label>
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="hero@realm.com"
          autoComplete="email"
          className={inputCls + " mb-4"}
        />

        {/* Password */}
        <label className="block font-pixel text-[9px] text-rpg-accent mb-2">PASSWORD</label>
        <input
          type="password"
          value={pass}
          onChange={(e) => setPass(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="••••••"
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          className={inputCls + " mb-4"}
        />

        {/* Sign-up extras */}
        {mode === "signup" && (
          <>
            <label className="block font-pixel text-[9px] text-rpg-accent mb-2">HERO NAME</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              maxLength={16}
              placeholder="e.g. Aria the Bold"
              className={inputCls + " mb-4"}
            />

            <label className="block font-pixel text-[9px] text-rpg-accent mb-2">CHOOSE YOUR CLASS</label>
            <div className="grid grid-cols-3 gap-2 mb-2">
              {CLASSES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCls(c)}
                  title={c.blurb}
                  className={
                    "p-3 flex flex-col items-center gap-1 press-down transition-transform duration-75 " +
                    (cls.id === c.id
                      ? "bg-rpg-border text-white shadow-[0_0_0_2px_var(--rpg-outline),3px_3px_0_rgba(0,0,0,0.5)]"
                      : "bg-black/30 text-white/70 hover:bg-white/10")
                  }
                >
                  <span className="text-2xl">{c.icon}</span>
                  <span className="font-pixel text-[8px]">{c.name.toUpperCase()}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-white/50 mb-4 min-h-[1.5em]">▸ {cls.blurb}</p>
          </>
        )}

        {error && (
          <div className="mb-4 p-2 bg-rpg-health/15 border-l-4 border-rpg-health text-sm text-rpg-health">{error}</div>
        )}

        <button
          onClick={submit}
          className="w-full font-pixel text-xs py-4 rpg-button-accent pixel-button"
        >
          {mode === "signup" ? "▶ CREATE ACCOUNT" : "▶ ENTER THE REALM"}
        </button>

        <p className="text-center font-pixel text-[7px] text-white/35 mt-5 leading-relaxed">
          DEMO LOGIN — YOUR ACCOUNT &amp; QUEST SAVE TO THIS DEVICE.
          <br />
          <span className="blink-caret text-rpg-accent">▮ PRESS START</span>
        </p>
      </div>
    </div>
  );
}
