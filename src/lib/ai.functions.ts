import { createServerFn } from "@tanstack/react-start";
import { generateText, Output, NoObjectGeneratedError } from "ai";
import { z } from "zod";
import { createLovableAiGatewayProvider } from "./ai-gateway.server";

const MODEL = "google/gemini-2.5-flash";

function gateway() {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("Missing LOVABLE_API_KEY");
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
export const tutorChat = createServerFn({ method: "POST" })
  .inputValidator((i: unknown) =>
    z
      .object({
        subject: z.string().optional(),
        material: z.string().optional(),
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
    const { text } = await generateText({
      model: g(MODEL),
      system: sys,
      messages: data.history,
    });
    return { text };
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
