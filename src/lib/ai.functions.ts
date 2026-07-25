import { createServerFn } from "@tanstack/react-start";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { z } from "zod";
import {
  createGeminiProvider,
  createLovableAiGatewayProvider,
} from "./ai-gateway.server";

const MODEL = "google/gemini-2.5-flash";

function gateway() {
  // Prefer a direct Gemini key (local dev); fall back to the Lovable
  // gateway key (auto-injected in Lovable's cloud).
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const provider = createGeminiProvider(geminiKey);
    // Direct Gemini: use the always-current flash model (bare id, no "google/").
    // gemini-2.5-flash is blocked for newer keys, so pin to gemini-flash-latest.
    return (_model: string) => provider("gemini-flash-latest");
  }
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing GEMINI_API_KEY or LOVABLE_API_KEY");
  // Lovable's cloud gateway still serves the prefixed model id.
  return createLovableAiGatewayProvider(key);
}

// --- Task breakdown ---
export const breakdownTask = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        title: z.string().min(1),
        detail: z.string().optional(),
        totalMinutes: z.number().min(5).max(600).default(60),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    try {
      const { output } = await generateText({
        model: g(MODEL),
        output: Output.object({
          schema: z.object({
            subtasks: z.array(
              z.object({
                title: z.string(),
                estimateMin: z.number(),
              }),
            ),
          }),
        }),
        system:
          "You are a study coach. Break large student tasks into 3-5 concrete, actionable subtasks with realistic time estimates in minutes. Total minutes should roughly match the target. Reply ONLY with valid JSON matching the schema.",
        prompt: `Task: "${data.title}"\n${data.detail ? `Details: ${data.detail}\n` : ""}Target total: ${data.totalMinutes} min.`,
      });
      return output;
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e)) {
        const parsed = tryParseSubtasks(e.text, data.totalMinutes);
        if (parsed) return parsed;
      }
      // Fallback: evenly split
      const each = Math.max(5, Math.round(data.totalMinutes / 3));
      return {
        subtasks: [
          { title: `Outline ${data.title}`, estimateMin: each },
          { title: `Work through ${data.title}`, estimateMin: each },
          { title: `Review & recap ${data.title}`, estimateMin: each },
        ],
      };
    }
  });

function tryParseSubtasks(text: string | undefined, total: number) {
  if (!text) return null;
  try {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    if (parsed && Array.isArray(parsed.subtasks)) {
      return {
        subtasks: parsed.subtasks
          .filter((s: unknown): s is { title: string; estimateMin?: number } =>
            !!s && typeof (s as { title?: unknown }).title === "string",
          )
          .map((s: { title: string; estimateMin?: number }) => ({
            title: s.title,
            estimateMin: typeof s.estimateMin === "number" ? s.estimateMin : Math.round(total / 3),
          })),
      };
    }
  } catch {
    // ignore
  }
  return null;
}

// --- Exam Boss: turn an exam into a beatable boss with topic "weak points" ---
export const generateBossPlan = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        examName: z.string().min(1),
        subject: z.string().optional(),
        material: z.string().optional(),
        daysUntil: z.number().min(0).max(365),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    const material = data.material ? `\nStudent's notes (derive real topics from these):\n"""${data.material.slice(0, 3000)}"""` : "";
    try {
      const { output } = await generateText({
        model: g(MODEL),
        output: Output.object({
          schema: z.object({
            bossName: z.string(),
            battleCry: z.string(),
            strategy: z.string(),
            topics: z.array(z.object({ name: z.string(), tip: z.string() })).min(3).max(10),
          }),
        }),
        system:
          "You are the game master of a retro RPG study app. Convert an upcoming exam into a 'boss'. Give the boss a dramatic but subject-appropriate name, a 1-sentence battle cry, and a short revision strategy that accounts for the days remaining. Then list the exam's key topics as the boss's weak points — each topic is one hit point. For each topic add a one-line study tip. Base topics on the student's notes if given, else infer standard topics for the subject. Reply ONLY with JSON matching the schema.",
        prompt: `Exam: "${data.examName}". Subject: ${data.subject ?? "general"}. Days until exam: ${data.daysUntil}.${material}`,
      });
      return output;
    } catch (e) {
      const fallback = {
        bossName: `The ${data.examName} Colossus`,
        battleCry: "You cannot pass unprepared, hero.",
        strategy: `Split ${data.examName} into topics and clear one per day. Review everything the night before.`,
        topics: [
          { name: "Core concepts", tip: "Summarize each in your own words." },
          { name: "Key formulas / definitions", tip: "Make flashcards and self-test." },
          { name: "Practice problems", tip: "Do past questions under timed conditions." },
          { name: "Weak spots", tip: "Revisit whatever you got wrong first." },
        ],
      };
      if (NoObjectGeneratedError.isInstance(e) && e.text) {
        try {
          const match = e.text.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed.topics) && parsed.topics.length) return parsed;
          }
        } catch {
          // ignore
        }
      }
      return fallback;
    }
  });

// --- Daily plan ---
export const generateDailyPlan = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        subjects: z.array(
          z.object({ id: z.string(), name: z.string(), level: z.number(), weakest: z.boolean().optional() }),
        ),
        openTasks: z.array(
          z.object({
            id: z.string(),
            title: z.string(),
            subject: z.string().nullable(),
            estimateMin: z.number(),
            priority: z.string(),
          }),
        ),
        availableMinutes: z.number().min(30).max(600).default(180),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    try {
      const { output } = await generateText({
        model: g(MODEL),
        output: Output.object({
          schema: z.object({
            orderedTaskIds: z.array(z.string()),
            reasoning: z.string(),
          }),
        }),
        system:
          "You plan a student's study day. Prioritize the weakest subject and boss/alpha tasks, but include variety. Never exceed available minutes. Return ONLY JSON with task ids in the order to tackle them, plus a short 1-2 sentence reasoning in retro RPG-narrator tone.",
        prompt: JSON.stringify(data),
      });
      return output;
    } catch (e) {
      const fallback = {
        orderedTaskIds: data.openTasks.map((t) => t.id),
        reasoning: "The strategist scribbles a plain plan: tackle quests top to bottom, hero.",
      };
      if (NoObjectGeneratedError.isInstance(e) && e.text) {
        try {
          const match = e.text.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed.orderedTaskIds)) return parsed;
          }
        } catch {
          // ignore
        }
      }
      return fallback;
    }
  });

// --- Auto-schedule: fit open tasks into free timetable slots ---
type ScheduleInput = {
  tasks: { id: string; title: string; subject: string | null; estimateMin: number; priority: string }[];
  existing: { day: number; startMin: number; durationMin: number }[];
  dayStartMin: number;
  dayEndMin: number;
  sessionMaxMin: number;
};

// Greedy packer used as a guaranteed fallback (and to sanitize AI output).
// Places each task in the earliest free slot Mon→Sun within the study window.
function greedySchedule(data: ScheduleInput) {
  const prio: Record<string, number> = { boss: 0, alpha: 1, normal: 2 };
  const sorted = [...data.tasks].sort((a, b) => (prio[a.priority] ?? 2) - (prio[b.priority] ?? 2));
  const occupied: [number, number][][] = Array.from({ length: 7 }, () => []);
  data.existing.forEach((b) => {
    if (b.day >= 0 && b.day < 7) occupied[b.day].push([b.startMin, b.startMin + b.durationMin]);
  });
  const GAP = 10;
  const blocks: { taskId: string; day: number; startMin: number; durationMin: number }[] = [];
  for (const t of sorted) {
    const dur = Math.min(Math.max(15, t.estimateMin), data.dayEndMin - data.dayStartMin);
    let placed = false;
    for (let day = 0; day < 7 && !placed; day++) {
      const slots = [...occupied[day]].sort((a, b) => a[0] - b[0]);
      let cursor = data.dayStartMin;
      let spot: number | null = null;
      for (const [s, e] of slots) {
        if (s - cursor >= dur) {
          spot = cursor;
          break;
        }
        cursor = Math.max(cursor, e + GAP);
      }
      if (spot === null && cursor + dur <= data.dayEndMin) spot = cursor;
      if (spot !== null && spot + dur <= data.dayEndMin) {
        blocks.push({ taskId: t.id, day, startMin: spot, durationMin: dur });
        occupied[day].push([spot, spot + dur]);
        placed = true;
      }
    }
  }
  return { blocks, reasoning: "The strategist packed your quests into the week's open slots — boss and alpha quests first." };
}

export const autoScheduleTasks = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        tasks: z
          .array(
            z.object({
              id: z.string(),
              title: z.string(),
              subject: z.string().nullable(),
              estimateMin: z.number(),
              priority: z.string(),
            }),
          )
          .min(1),
        existing: z.array(z.object({ day: z.number(), startMin: z.number(), durationMin: z.number() })),
        dayStartMin: z.number().default(6 * 60),
        dayEndMin: z.number().default(22 * 60),
        sessionMaxMin: z.number().default(90),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    try {
      const { output } = await generateText({
        model: g(MODEL),
        output: Output.object({
          schema: z.object({
            blocks: z.array(
              z.object({
                taskId: z.string(),
                day: z.number().min(0).max(6),
                startMin: z.number(),
                durationMin: z.number(),
              }),
            ),
            reasoning: z.string(),
          }),
        }),
        system:
          "You are a study scheduler for a weekly timetable (days 0=Mon..6=Sun). Place each task into a time block within the daily study window [dayStartMin, dayEndMin] (minutes from midnight). Never overlap the existing blocks or each other; leave small gaps between sessions. Prioritize the weakest subject and boss/alpha tasks earlier in the week. Split tasks longer than sessionMaxMin into multiple blocks on different days. Use each task's id as taskId. Add a 1-2 sentence reasoning in retro RPG-narrator tone. Reply ONLY with JSON.",
        prompt: JSON.stringify(data),
      });
      // sanitize: keep only valid, non-empty placements; fall back if AI returned nothing usable
      const valid = (output.blocks ?? []).filter(
        (b) =>
          data.tasks.some((t) => t.id === b.taskId) &&
          b.day >= 0 &&
          b.day <= 6 &&
          b.durationMin > 0 &&
          b.startMin >= 0,
      );
      if (!valid.length) return greedySchedule(data);
      return { blocks: valid, reasoning: output.reasoning };
    } catch (e) {
      if (NoObjectGeneratedError.isInstance(e) && e.text) {
        try {
          const match = e.text.match(/\{[\s\S]*\}/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            if (Array.isArray(parsed.blocks) && parsed.blocks.length) return parsed;
          }
        } catch {
          // ignore
        }
      }
      return greedySchedule(data);
    }
  });

// --- Mascot encouragement ---
export const mascotMessage = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        streak: z.number(),
        xp: z.number(),
        completedToday: z.number(),
        weakestSubject: z.string().optional(),
        mood: z.enum(["greet", "won", "missed", "encourage"]).default("greet"),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    const { text } = await generateText({
      model: g(MODEL),
      system:
        "You are Emberling, a tiny dragon mascot in a retro RPG study game. Speak in short 1-2 sentences, warm and slightly playful, like a JRPG companion. NEVER use emojis. Never mention being an AI.",
      prompt: `State: streak=${data.streak} days, XP=${data.xp}, tasks completed today=${data.completedToday}, weakest subject=${data.weakestSubject ?? "none"}, mood=${data.mood}. Say something to the player.`,
    });
    return { text };
  });

// --- Tutor chat / concept explain ---
const MAX_WORKSHEET_PAYLOAD = 6 * 1024 * 1024; // ~6MB of base64 across all files

export const tutorChat = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        subject: z.string().optional(),
        material: z.string().optional(),
        worksheets: z
          .array(z.object({ name: z.string(), mime: z.string(), dataUrl: z.string() }))
          .max(6)
          .optional(),
        history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() })),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    const sys = `You are a friendly, patient AI tutor in a retro RPG-themed study app.
${data.subject ? `Subject focus: ${data.subject}.` : ""}
${data.material ? `Student's uploaded material (use it as ground truth if relevant):\n"""${data.material.slice(0, 4000)}"""` : ""}
Rules: Explain step by step. Give quick worked examples. If asked, generate 3 practice quiz questions with answers. Keep replies under 200 words unless asked for depth.`;

    // Attach uploaded worksheets (PDFs/images as files, text files inlined)
    // as a leading user message so the model can read them.
    type Part =
      | { type: "text"; text: string }
      | { type: "file"; data: string; mediaType: string };
    const parts: Part[] = [];
    let budget = MAX_WORKSHEET_PAYLOAD;
    const skipped: string[] = [];
    for (const w of data.worksheets ?? []) {
      if (w.dataUrl.length > budget) {
        skipped.push(w.name);
        continue;
      }
      budget -= w.dataUrl.length;
      if (w.mime.startsWith("text/") || w.mime === "application/json") {
        const base64 = w.dataUrl.slice(w.dataUrl.indexOf(",") + 1);
        const text = Buffer.from(base64, "base64").toString("utf8").slice(0, 20000);
        parts.push({ type: "text", text: `Worksheet "${w.name}":\n"""${text}"""` });
      } else if (w.mime === "application/pdf" || w.mime.startsWith("image/")) {
        parts.push({ type: "text", text: `Worksheet "${w.name}":` });
        parts.push({ type: "file", data: w.dataUrl, mediaType: w.mime });
      } else {
        skipped.push(w.name);
      }
    }
    const messages: Parameters<typeof generateText>[0]["messages"] = parts.length
      ? [
          {
            role: "user" as const,
            content: [
              { type: "text" as const, text: "These are my uploaded worksheets — use them as ground truth when relevant." },
              ...parts,
            ],
          },
          ...data.history,
        ]
      : data.history;

    const { text } = await generateText({
      model: g(MODEL),
      system: sys,
      messages,
    });
    const note = skipped.length ? `\n\n(Note: couldn't read: ${skipped.join(", ")})` : "";
    return { text: text + note };
  });

// --- Grade / mistake analysis ---
export const analyzeMistakes = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        subject: z.string(),
        score: z.number(),
        outOf: z.number(),
        mistakes: z.string().min(1),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    const { text } = await generateText({
      model: g(MODEL),
      system:
        "You analyze a student's test mistakes and give a concise action plan (max 5 bullet points) for how to fix the underlying gaps. Be specific. Suggest 1 study technique and 1 practice source type.",
      prompt: `Subject: ${data.subject}. Score: ${data.score}/${data.outOf}. Mistakes:\n${data.mistakes}`,
    });
    return { suggestion: text };
  });

// --- Habit analysis ---
export const analyzeHabits = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        minutesByDay: z.array(z.object({ date: z.string(), minutes: z.number() })),
        minutesBySubject: z.array(z.object({ name: z.string(), minutes: z.number() })),
        streak: z.number(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    const g = gateway();
    const { text } = await generateText({
      model: g(MODEL),
      system:
        "You are a study habits analyst. Given a week of study data, produce 3 short insights (each 1 sentence) about the student's patterns, followed by ONE specific recommendation for next week. Retro RPG-narrator tone but clear.",
      prompt: JSON.stringify(data),
    });
    return { text };
  });
