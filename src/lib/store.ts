// LocalStorage-backed state for Study_Squire.
// Meets bootcamp requirement: user data lives in Local Storage.

import { useEffect, useState, useSyncExternalStore } from "react";

export type Worksheet = {
  id: string;
  name: string;
  mime: string;
  dataUrl: string; // base64
  size: number;
  addedAt: number;
};

export type Subject = {
  id: string;
  name: string;
  color: string; // hex
  icon: string; // emoji
  level: number;
  xp: number;
  weakest?: boolean;
  notes: string; // uploaded/pasted material
  worksheets?: Worksheet[];
};

export type Task = {
  id: string;
  subjectId: string | null;
  title: string;
  detail?: string;
  estimateMin: number;
  done: boolean;
  createdAt: number;
  completedAt?: number;
  priority: "boss" | "alpha" | "normal";
  xp: number;
  parentId?: string; // for AI-broken-down subtasks
};

export type FocusSession = {
  id: string;
  subjectId?: string | null;
  startedAt: number;
  minutes: number;
  completed: boolean;
};

export type GradeEntry = {
  id: string;
  subjectId: string;
  title: string;
  score: number;
  outOf: number;
  mistakes: string; // free-form
  suggestion?: string; // AI suggestion
  createdAt: number;
};

export type PartyMember = {
  id: string;
  name: string;
  focusUntil: number | null;
};

export type Room = {
  id: string;
  name: string;
  code: string;
  meetUrl?: string;
  members: PartyMember[];
  createdAt: number;
};

export type ScheduleBlock = {
  id: string;
  subjectId: string | null;
  title: string;
  day: number; // 0=Mon .. 6=Sun
  startMin: number; // minutes from 00:00
  durationMin: number;
};

export type AppState = {
  playerName: string;
  xp: number;
  gold: number;
  streak: number;
  lastActiveDate: string; // YYYY-MM-DD
  cheatDaysLeft: number;
  subjects: Subject[];
  tasks: Task[];
  sessions: FocusSession[];
  grades: GradeEntry[];
  rooms: Room[];
  schedule: ScheduleBlock[];
  todaysPlan?: { generatedAt: number; taskIds: string[] };
};

const STORAGE_KEY = "study_squire_state_v1";

const todayStr = () => new Date().toISOString().slice(0, 10);

const defaultState = (): AppState => ({
  playerName: "Cadet",
  xp: 0,
  gold: 250,
  streak: 0,
  lastActiveDate: todayStr(),
  cheatDaysLeft: 1,
  subjects: [
    { id: "s1", name: "Mathematics", color: "#ff4747", icon: "🧮", level: 1, xp: 20, weakest: true, notes: "" },
    { id: "s2", name: "Biology", color: "#a7f070", icon: "🧪", level: 2, xp: 60, notes: "" },
    { id: "s3", name: "Literature", color: "#0099db", icon: "📖", level: 3, xp: 40, notes: "" },
  ],
  tasks: [
    { id: "t1", subjectId: "s1", title: "Practice Integration Rules", estimateMin: 45, done: false, createdAt: Date.now(), priority: "alpha", xp: 250 },
    { id: "t2", subjectId: "s2", title: "Read Krebs cycle chapter", estimateMin: 30, done: false, createdAt: Date.now(), priority: "normal", xp: 150 },
    { id: "t3", subjectId: "s3", title: "Draft essay outline", estimateMin: 60, done: false, createdAt: Date.now(), priority: "boss", xp: 500 },
  ],
  sessions: [],
  grades: [],
  rooms: [],
  schedule: [
    { id: "b1", subjectId: "s1", title: "Math practice", day: 0, startMin: 9 * 60, durationMin: 60 },
    { id: "b2", subjectId: "s2", title: "Biology reading", day: 1, startMin: 14 * 60, durationMin: 45 },
    { id: "b3", subjectId: "s3", title: "Essay drafting", day: 3, startMin: 16 * 60, durationMin: 90 },
  ],
});

// --- store plumbing ---

let state: AppState = defaultState();
let hydrated = false;
const listeners = new Set<() => void>();

function load() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...defaultState(), ...JSON.parse(raw) };
  } catch {
    // ignore
  }
  // Streak / decay maintenance
  const today = todayStr();
  if (state.lastActiveDate && state.lastActiveDate !== today) {
    const last = new Date(state.lastActiveDate).getTime();
    const now = new Date(today).getTime();
    const days = Math.round((now - last) / 86400000);
    if (days === 1) {
      // yesterday — streak preserved, but no study today yet; no decay
    } else if (days > 1) {
      // missed at least one full day
      const missed = days - 1;
      if (state.cheatDaysLeft >= missed) {
        state.cheatDaysLeft -= missed;
      } else {
        const uncovered = missed - state.cheatDaysLeft;
        state.cheatDaysLeft = 0;
        state.streak = 0;
        // point decay
        state.xp = Math.max(0, state.xp - uncovered * 50);
      }
    }
  }
  hydrated = true;
  save();
}

function save() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function emit() {
  save();
  listeners.forEach((l) => l());
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const serverState = defaultState();

export function useStore<T>(selector: (s: AppState) => T): T {
  useEffect(() => {
    if (!hydrated) load();
  }, []);
  const snapshot = useSyncExternalStore(
    subscribe,
    () => state,
    () => serverState,
  );
  return selector(snapshot);
}

export function useHydrated() {
  const [h, setH] = useState(false);
  useEffect(() => {
    if (!hydrated) load();
    setH(true);
  }, []);
  return h;
}

export function getState(): AppState {
  if (!hydrated && typeof window !== "undefined") load();
  return state;
}

export function update(mutator: (draft: AppState) => void) {
  if (!hydrated && typeof window !== "undefined") load();
  const next = structuredClone(state);
  mutator(next);
  state = next;
  emit();
}

// --- actions ---

const uid = () => Math.random().toString(36).slice(2, 10);

function markActive() {
  const today = todayStr();
  const last = state.lastActiveDate;
  if (last !== today) {
    // treat as new active day → streak++
    state.streak += 1;
    state.lastActiveDate = today;
  }
}

export const actions = {
  addSubject(name: string, icon = "📘", color = "#3b5dc9") {
    update((s) => {
      s.subjects.push({
        id: uid(),
        name,
        icon,
        color,
        level: 1,
        xp: 0,
        notes: "",
      });
    });
  },
  updateSubject(id: string, patch: Partial<Subject>) {
    update((s) => {
      const sub = s.subjects.find((x) => x.id === id);
      if (sub) Object.assign(sub, patch);
    });
  },
  setWeakest(id: string) {
    update((s) => {
      s.subjects.forEach((sub) => (sub.weakest = sub.id === id));
    });
  },
  deleteSubject(id: string) {
    update((s) => {
      s.subjects = s.subjects.filter((x) => x.id !== id);
      s.tasks = s.tasks.filter((t) => t.subjectId !== id);
    });
  },
  addWorksheet(subjectId: string, w: Omit<Worksheet, "id" | "addedAt">) {
    update((s) => {
      const sub = s.subjects.find((x) => x.id === subjectId);
      if (!sub) return;
      if (!sub.worksheets) sub.worksheets = [];
      sub.worksheets.push({ ...w, id: uid(), addedAt: Date.now() });
    });
  },
  renameWorksheet(subjectId: string, worksheetId: string, name: string) {
    update((s) => {
      const w = s.subjects.find((x) => x.id === subjectId)?.worksheets?.find((y) => y.id === worksheetId);
      if (w) w.name = name;
    });
  },
  deleteWorksheet(subjectId: string, worksheetId: string) {
    update((s) => {
      const sub = s.subjects.find((x) => x.id === subjectId);
      if (sub?.worksheets) sub.worksheets = sub.worksheets.filter((w) => w.id !== worksheetId);
    });
  },

  addTask(input: Omit<Task, "id" | "createdAt" | "done" | "xp"> & { xp?: number }) {
    update((s) => {
      s.tasks.push({
        id: uid(),
        createdAt: Date.now(),
        done: false,
        xp: input.xp ?? (input.priority === "boss" ? 500 : input.priority === "alpha" ? 250 : 100),
        ...input,
      });
    });
  },
  addSubtasks(parentId: string, subs: { title: string; estimateMin: number }[]) {
    update((s) => {
      const parent = s.tasks.find((t) => t.id === parentId);
      if (!parent) return;
      subs.forEach((sub) =>
        s.tasks.push({
          id: uid(),
          createdAt: Date.now(),
          done: false,
          subjectId: parent.subjectId,
          title: sub.title,
          estimateMin: sub.estimateMin,
          priority: "normal",
          xp: Math.round((parent.xp / subs.length) * 0.6),
          parentId,
        }),
      );
    });
  },
  toggleTask(id: string) {
    update((s) => {
      const t = s.tasks.find((x) => x.id === id);
      if (!t) return;
      t.done = !t.done;
      if (t.done) {
        t.completedAt = Date.now();
        s.xp += t.xp;
        s.gold += Math.round(t.xp / 5);
        if (t.subjectId) {
          const sub = s.subjects.find((x) => x.id === t.subjectId);
          if (sub) {
            sub.xp += t.xp;
            while (sub.xp >= sub.level * 100) {
              sub.xp -= sub.level * 100;
              sub.level += 1;
            }
          }
        }
        markActive.call(null);
        const today = todayStr();
        if (s.lastActiveDate !== today) {
          s.streak += 1;
          s.lastActiveDate = today;
        }
      } else {
        s.xp = Math.max(0, s.xp - t.xp);
      }
    });
  },
  deleteTask(id: string) {
    update((s) => {
      s.tasks = s.tasks.filter((t) => t.id !== id && t.parentId !== id);
    });
  },

  logFocusSession(minutes: number, subjectId?: string | null) {
    update((s) => {
      s.sessions.push({
        id: uid(),
        subjectId: subjectId ?? null,
        startedAt: Date.now() - minutes * 60_000,
        minutes,
        completed: true,
      });
      const gained = minutes * 5;
      s.xp += gained;
      s.gold += Math.round(minutes / 2);
      if (subjectId) {
        const sub = s.subjects.find((x) => x.id === subjectId);
        if (sub) {
          sub.xp += gained;
          while (sub.xp >= sub.level * 100) {
            sub.xp -= sub.level * 100;
            sub.level += 1;
          }
        }
      }
      const today = todayStr();
      if (s.lastActiveDate !== today) {
        s.streak += 1;
        s.lastActiveDate = today;
      }
    });
  },

  addGrade(input: Omit<GradeEntry, "id" | "createdAt">) {
    update((s) => {
      s.grades.push({ ...input, id: uid(), createdAt: Date.now() });
    });
  },
  setGradeSuggestion(id: string, suggestion: string) {
    update((s) => {
      const g = s.grades.find((x) => x.id === id);
      if (g) g.suggestion = suggestion;
    });
  },
  deleteGrade(id: string) {
    update((s) => {
      s.grades = s.grades.filter((x) => x.id !== id);
    });
  },

  createRoom(name: string) {
    let code = "";
    update((s) => {
      code = Math.random().toString(36).slice(2, 6).toUpperCase();
      s.rooms.push({
        id: uid(),
        name,
        code,
        members: [{ id: uid(), name: s.playerName, focusUntil: null }],
        createdAt: Date.now(),
      });
    });
    return code;
  },
  joinRoom(code: string, memberName: string) {
    update((s) => {
      const room = s.rooms.find((r) => r.code === code.toUpperCase());
      if (room && !room.members.some((m) => m.name === memberName)) {
        room.members.push({ id: uid(), name: memberName, focusUntil: null });
      }
    });
  },
  setMemberFocus(roomId: string, memberId: string, minutes: number) {
    update((s) => {
      const room = s.rooms.find((r) => r.id === roomId);
      const m = room?.members.find((x) => x.id === memberId);
      if (m) m.focusUntil = Date.now() + minutes * 60_000;
    });
  },
  setRoomMeetUrl(id: string, meetUrl: string) {
    update((s) => {
      const room = s.rooms.find((r) => r.id === id);
      if (room) room.meetUrl = meetUrl;
    });
  },
  deleteRoom(id: string) {
    update((s) => {
      s.rooms = s.rooms.filter((r) => r.id !== id);
    });
  },

  spendGold(amount: number): boolean {
    let ok = false;
    update((s) => {
      if (s.gold >= amount) {
        s.gold -= amount;
        ok = true;
      }
    });
    return ok;
  },
  addCheatDay() {
    if (actions.spendGold(300)) {
      update((s) => {
        s.cheatDaysLeft += 1;
      });
      return true;
    }
    return false;
  },
  setPlayerName(name: string) {
    update((s) => {
      s.playerName = name;
    });
  },
  setTodaysPlan(taskIds: string[]) {
    update((s) => {
      s.todaysPlan = { generatedAt: Date.now(), taskIds };
    });
  },
  addScheduleBlock(input: Omit<ScheduleBlock, "id">) {
    update((s) => {
      s.schedule.push({ ...input, id: uid() });
    });
  },
  updateScheduleBlock(id: string, patch: Partial<ScheduleBlock>) {
    update((s) => {
      const b = s.schedule.find((x) => x.id === id);
      if (b) Object.assign(b, patch);
    });
  },
  deleteScheduleBlock(id: string) {
    update((s) => {
      s.schedule = s.schedule.filter((x) => x.id !== id);
    });
  },
  reset() {
    state = defaultState();
    emit();
  },
};

// --- selectors ---

export const selectors = {
  totalMinutesThisWeek(s: AppState) {
    const weekAgo = Date.now() - 7 * 86400000;
    return s.sessions.filter((x) => x.startedAt > weekAgo).reduce((a, b) => a + b.minutes, 0);
  },
  minutesByDay(s: AppState) {
    const days: Record<string, number> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
      days[d] = 0;
    }
    s.sessions.forEach((sess) => {
      const d = new Date(sess.startedAt).toISOString().slice(0, 10);
      if (d in days) days[d] += sess.minutes;
    });
    return Object.entries(days).map(([date, minutes]) => ({ date, minutes }));
  },
  minutesBySubject(s: AppState) {
    const map: Record<string, number> = {};
    s.sessions.forEach((sess) => {
      if (!sess.subjectId) return;
      map[sess.subjectId] = (map[sess.subjectId] ?? 0) + sess.minutes;
    });
    return s.subjects.map((sub) => ({
      name: sub.name,
      minutes: map[sub.id] ?? 0,
      color: sub.color,
    }));
  },
  weakestSubject(s: AppState) {
    return (
      s.subjects.find((x) => x.weakest) ??
      [...s.subjects].sort((a, b) => a.level - b.level || a.xp - b.xp)[0]
    );
  },
  activeTasks(s: AppState) {
    return s.tasks.filter((t) => !t.done);
  },
  completedToday(s: AppState) {
    const today = todayStr();
    return s.tasks.filter(
      (t) => t.done && t.completedAt && new Date(t.completedAt).toISOString().slice(0, 10) === today,
    ).length;
  },
};

// Fake "average student" stats used on Stats page.
export const AVERAGE_STUDENT = {
  minutesPerDay: 90,
  tasksPerWeek: 12,
  streak: 4,
};
