import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "accent" | "danger" | "ghost" | "xp";
type Size = "sm" | "md" | "lg";

const variantCls: Record<Variant, string> = {
  primary: "bg-rpg-border text-white",
  accent: "bg-rpg-accent text-black",
  danger: "bg-rpg-health text-white",
  ghost: "bg-zinc-800 text-white",
  xp: "bg-rpg-xp text-black",
};

const sizeCls: Record<Size, string> = {
  sm: "px-3 py-2 text-[8px]",
  md: "px-4 py-3 text-[10px]",
  lg: "px-6 py-4 text-xs",
};

export const PixelBtn = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }
>(({ variant = "primary", size = "md", className, ...rest }, ref) => (
  <button
    ref={ref}
    {...rest}
    className={cn(
      "font-pixel pixel-button uppercase active:translate-x-[2px] active:translate-y-[2px] active:shadow-none transition-transform duration-75 disabled:opacity-50 disabled:cursor-not-allowed",
      variantCls[variant],
      sizeCls[size],
      className,
    )}
  />
));
PixelBtn.displayName = "PixelBtn";

export function PixelPanel({
  children,
  className,
  title,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <section className={cn("rpg-card p-5 md:p-6 relative", title && "mt-4 pt-8", className)}>
      {title ? (
        // Classic JRPG window title plate, sitting on the top border
        <h2 className="absolute -top-4 left-4 bg-[#0b0d1c] text-rpg-accent font-pixel text-[10px] md:text-xs px-3 py-2 shadow-[0_0_0_2px_var(--rpg-frame)]">
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

export function PixelInput({ className, ...rest }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={cn(
        "w-full bg-black/40 border-2 border-rpg-border/30 focus:border-rpg-accent outline-none p-3 text-base font-mono",
        className,
      )}
    />
  );
}

export function PixelTextarea({ className, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...rest}
      className={cn(
        "w-full bg-black/40 border-2 border-rpg-border/30 focus:border-rpg-accent outline-none p-3 text-base font-mono",
        className,
      )}
    />
  );
}

export function Badge({ children, tone = "default" }: { children: React.ReactNode; tone?: "default" | "danger" | "accent" | "xp" }) {
  const cls =
    tone === "danger"
      ? "bg-rpg-health text-white"
      : tone === "accent"
        ? "bg-rpg-accent text-black"
        : tone === "xp"
          ? "bg-rpg-xp text-black"
          : "bg-zinc-800 text-white";
  return <span className={cn("px-2 py-1 font-pixel text-[8px] shadow-[0_0_0_2px_var(--rpg-outline)]", cls)}>{children}</span>;
}
