// LocalStorage-backed state for FocusU.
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

export type BossTopic = {
  id: string;
  name: string;
  tip: string;
  cleared: boolean; // true = weak point struck (damage dealt)
};

export type Boss = {
  id: string;
  examName: string;
  subjectId: string | null;
  bossName: string;
  battleCry: string;
  strategy: string;
  examDate: string; // YYYY-MM-DD
  topics: BossTopic[];
  defeatedAt?: number;
  createdAt: number;
};

export type AppState = {
  playerName: string;
  loggedIn: boolean;
  email?: string;
  heroClass?: string;
  xp: number;
  gold: number;
  streak: number;
  lastActiveDate: string; // YYYY-MM-DD
  cheatDaysLeft: number;
  inventory: Record<string, number>; // shop item id -> owned count
  equippedAvatar: { id: string; icon: string; name: string } | null;
  subjects: Subject[];
  tasks: Task[];
  sessions: FocusSession[];
  grades: GradeEntry[];
  rooms: Room[];
  schedule: ScheduleBlock[];
  bosses: Boss[];
  unlocked: string[]; // nav routes the player has discovered
  todaysPlan?: { generatedAt: number; taskIds: string[] };
};

const STORAGE_KEY = "study_squire_state_v1";

const todayStr = () => new Date().toISOString().slice(0, 10);

const defaultState = (): AppState => ({
  playerName: "Cadet",
  loggedIn: false,
  xp: 0,
  gold: 250,
  streak: 0,
  lastActiveDate: todayStr(),
  cheatDaysLeft: 1,
  inventory: {},
  equippedAvatar: null,
  // A fresh hero starts with three subjects to explore. Everything else —
  // quests, focus sessions, bosses — begins empty so the world unlocks as
  // the player acts (see unlockedRoutes / the journey nav).
  subjects: [
    { id: "s1", name: "Mathematics", color: "#ff4747", icon: "🧮", level: 1, xp: 20, weakest: true, notes: "" },
    { id: "s2", name: "Biology", color: "#a7f070", icon: "🧪", level: 1, xp: 10, notes: "" },
    { id: "s3", name: "Literature", color: "#0099db", icon: "📖", level: 1, xp: 30, notes: "" },
  ],
  tasks: [],
  sessions: [],
  grades: [],
  rooms: [],
  schedule: [],
  bosses: [],
  unlocked: [],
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

// "Weakest Focus" buff: studying your weakest subject earns +20% XP.
const WEAKEST_XP_MULT = 1.2;

function isWeakestSubject(s: AppState, subjectId: string | null | undefined) {
  if (!subjectId) return false;
  const weakest =
    s.subjects.find((x) => x.weakest) ??
    [...s.subjects].sort((a, b) => a.level - b.level || a.xp - b.xp)[0];
  return weakest?.id === subjectId;
}

function boostedXp(s: AppState, subjectId: string | null | undefined, baseXp: number) {
  return isWeakestSubject(s, subjectId) ? Math.round(baseXp * WEAKEST_XP_MULT) : baseXp;
}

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
        const gained = boostedXp(s, t.subjectId, t.xp);
        t.completedAt = Date.now();
        s.xp += gained;
        s.gold += Math.round(t.xp / 5);
        if (t.subjectId) {
          const sub = s.subjects.find((x) => x.id === t.subjectId);
          if (sub) {
            sub.xp += gained;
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
        // undo the completion rewards (XP and gold) so toggling can't be farmed
        s.xp = Math.max(0, s.xp - boostedXp(s, t.subjectId, t.xp));
        s.gold = Math.max(0, s.gold - Math.round(t.xp / 5));
        if (t.subjectId) {
          const sub = s.subjects.find((x) => x.id === t.subjectId);
          if (sub) sub.xp = Math.max(0, sub.xp - boostedXp(s, t.subjectId, t.xp));
        }
      }
    });
  },
  deleteTask(id: string) {
    update((s) => {
      s.tasks = s.tasks.filter((t) => t.id !== id && t.parentId !== id);
    });
  },

  // rewarded=false for manual "log" entries: counts toward stats/streak,
  // but grants no XP/gold (prevents instant-reward farming).
  logFocusSession(minutes: number, subjectId?: string | null, rewarded = true) {
    update((s) => {
      s.sessions.push({
        id: uid(),
        subjectId: subjectId ?? null,
        startedAt: Date.now() - minutes * 60_000,
        minutes,
        completed: true,
      });
      const gained = rewarded ? boostedXp(s, subjectId, minutes * 5) : 0;
      s.xp += gained;
      s.gold += rewarded ? Math.round(minutes / 2) : 0;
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
  buyItem(itemId: string, price: number): boolean {
    let ok = false;
    update((s) => {
      if (s.gold >= price) {
        s.gold -= price;
        s.inventory[itemId] = (s.inventory[itemId] ?? 0) + 1;
        ok = true;
      }
    });
    return ok;
  },
  consumeItem(itemId: string): boolean {
    let ok = false;
    update((s) => {
      if ((s.inventory[itemId] ?? 0) > 0) {
        s.inventory[itemId] -= 1;
        ok = true;
      }
    });
    return ok;
  },
  equipAvatar(avatar: { id: string; icon: string; name: string } | null) {
    update((s) => {
      // must own the avatar to equip it
      if (avatar && (s.inventory[avatar.id] ?? 0) <= 0) return;
      s.equippedAvatar = avatar;
    });
  },
  setPlayerName(name: string) {
    update((s) => {
      s.playerName = name;
    });
  },
  // Local "login": names the hero and enters the realm. No server — the
  // profile lives in localStorage, per the bootcamp requirement.
  login(name: string, heroClass?: string, avatar?: { id: string; icon: string; name: string }, email?: string) {
    update((s) => {
      s.playerName = name.trim() || "Hero";
      s.loggedIn = true;
      if (email) s.email = email;
      if (heroClass) s.heroClass = heroClass;
      if (avatar) s.equippedAvatar = avatar;
    });
  },
  logout() {
    update((s) => {
      s.loggedIn = false;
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

  // --- Exam bosses ---
  addBoss(input: {
    examName: string;
    subjectId: string | null;
    examDate: string;
    bossName: string;
    battleCry: string;
    strategy: string;
    topics: { name: string; tip: string }[];
  }) {
    update((s) => {
      s.bosses.push({
        id: uid(),
        examName: input.examName,
        subjectId: input.subjectId,
        examDate: input.examDate,
        bossName: input.bossName,
        battleCry: input.battleCry,
        strategy: input.strategy,
        topics: input.topics.map((t) => ({ id: uid(), name: t.name, tip: t.tip, cleared: false })),
        createdAt: Date.now(),
      });
    });
  },
  // Strike a weak point: deal damage. Rewards XP the first time it's cleared.
  strikeBossTopic(bossId: string, topicId: string) {
    update((s) => {
      const boss = s.bosses.find((b) => b.id === bossId);
      const topic = boss?.topics.find((t) => t.id === topicId);
      if (!boss || !topic) return;
      const wasCleared = topic.cleared;
      topic.cleared = !topic.cleared;
      if (!wasCleared && topic.cleared) {
        // damage dealt -> reward, credit the linked subject, mark active
        const gained = boostedXp(s, boss.subjectId, 40);
        s.xp += gained;
        s.gold += 8;
        if (boss.subjectId) {
          const sub = s.subjects.find((x) => x.id === boss.subjectId);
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
        // boss defeated?
        if (boss.topics.every((t) => t.cleared) && !boss.defeatedAt) {
          boss.defeatedAt = Date.now();
          s.xp += 200; // slaying bonus
          s.gold += 100;
        }
      } else if (wasCleared && !topic.cleared) {
        // undo damage
        s.xp = Math.max(0, s.xp - boostedXp(s, boss.subjectId, 40));
        s.gold = Math.max(0, s.gold - 8);
        if (boss.defeatedAt) boss.defeatedAt = undefined;
      }
    });
  },
  deleteBoss(id: string) {
    update((s) => {
      s.bosses = s.bosses.filter((b) => b.id !== id);
    });
  },

  // Permanently reveal nav areas the player has discovered.
  markUnlocked(routes: string[]) {
    const missing = routes.filter((r) => !state.unlocked.includes(r));
    if (missing.length === 0) return; // avoid needless re-render
    update((s) => {
      missing.forEach((r) => {
        if (!s.unlocked.includes(r)) s.unlocked.push(r);
      });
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

// --- Progressive navigation: the world reveals itself as the player acts ---
export const NAV_CORE = ["/", "/subjects", "/todo"];

// Which nav routes are currently discovered. Core three are always open;
// the rest unlock from milestones in the player's own progress, plus any
// route they've explicitly visited (persisted in state.unlocked).
export function unlockedRoutes(s: AppState): Set<string> {
  const u = new Set<string>(NAV_CORE);
  s.unlocked?.forEach((r) => u.add(r));
  const level = Math.floor(s.xp / 1000) + 1;
  if (s.tasks.length > 0) {
    u.add("/focus");
    u.add("/timetable");
  }
  if (s.subjects.some((x) => (x.notes && x.notes.trim()) || (x.worksheets && x.worksheets.length))) {
    u.add("/tutor");
    u.add("/tools");
  }
  if (s.sessions.length > 0 || s.tasks.some((t) => t.done)) {
    u.add("/stats");
    u.add("/gradebook");
  }
  if (level >= 2 || s.bosses.length > 0) {
    u.add("/boss");
  }
  if (level >= 2 || s.gold !== 250 || s.bosses.some((b) => b.defeatedAt)) {
    u.add("/tavern");
    u.add("/shop");
  }
  return u;
}

// --- Companion pet: evolves with your level, its mood tracks your consistency ---
export type PetStage = {
  sprite: string;
  title: string;
  minLevel: number;
};

export const PET_STAGES: PetStage[] = [
  { sprite: "🥚", title: "Ember Egg", minLevel: 1 },
  { sprite: "🐣", title: "Hatchling", minLevel: 2 },
  { sprite: "🦎", title: "Fledgling Drake", minLevel: 4 },
  { sprite: "🐉", title: "Emberling", minLevel: 7 },
  { sprite: "🐲", title: "Elder Wyrm", minLevel: 12 },
];

export type PetMood = "happy" | "content" | "lonely" | "sick";

export const petSelectors = {
  stageIndex(level: number) {
    let idx = 0;
    PET_STAGES.forEach((st, i) => {
      if (level >= st.minLevel) idx = i;
    });
    return idx;
  },
  stage(level: number) {
    return PET_STAGES[petSelectors.stageIndex(level)];
  },
  nextStage(level: number) {
    const i = petSelectors.stageIndex(level);
    return i < PET_STAGES.length - 1 ? PET_STAGES[i + 1] : null;
  },
  // Mood from how recently the player studied.
  mood(s: AppState): PetMood {
    const today = todayStr();
    if (s.lastActiveDate === today) return "happy";
    const last = new Date(s.lastActiveDate).getTime();
    const days = Math.round((new Date(today).getTime() - last) / 86400000);
    if (days <= 1) return "content";
    if (days <= 3) return "lonely";
    return "sick";
  },
};

export const MOOD_INFO: Record<PetMood, { face: string; label: string; line: string }> = {
  happy: { face: "◕‿◕", label: "Delighted", line: "purrs happily — you studied today!" },
  content: { face: "・‿・", label: "Content", line: "waits patiently for today's quest." },
  lonely: { face: "・_・", label: "Lonely", line: "misses you. It's been a couple of days..." },
  sick: { face: "×_×", label: "Neglected", line: "looks faint. Study to nurse it back!" },
};
