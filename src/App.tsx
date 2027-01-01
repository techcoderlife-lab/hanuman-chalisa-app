import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { chaupais, closingDoha, openingDohas, type Verse } from "./verses";
import { meaningsHi, meaningsPa } from "./meanings";
import hanumanImg from "./assets/hanuman";
import banner2Img from "./assets/banner2";
import banner3Img from "./assets/banner3";
import { generateChalisaPdf, type PdfVerse } from "./pdf";

function localDayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function prettyDay(day: string, today: string): string {
  if (day === today) return "Today";
  const yesterday = new Date(`${today}T00:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  if (day === localDayKey(yesterday)) return "Yesterday";
  return new Date(`${day}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

type MeaningLang = "off" | "hi" | "en" | "hi-en" | "pa";
type ScriptMode = "hi" | "en" | "both";

const SCRIPT_OPTIONS: { value: ScriptMode; label: string }[] = [
  { value: "hi", label: "हिंदी" },
  { value: "en", label: "English" },
  { value: "both", label: "Both" },
];
const GOAL_OPTIONS = [1, 3, 5, 7, 11];
const PDF_SCRIPT_OPTIONS: { value: ScriptMode; label: string }[] = [
  { value: "hi", label: "Hindi (Devanagari)" },
  { value: "en", label: "English letters" },
  { value: "both", label: "Both — Hindi + English" },
];
const PDF_ARTH_OPTIONS: { value: MeaningLang; label: string }[] = [
  { value: "off", label: "No arth — path only" },
  { value: "hi", label: "हिंदी अर्थ" },
  { value: "en", label: "English meaning" },
  { value: "hi-en", label: "हिंदी + English mix (both arth)" },
  { value: "pa", label: "ਪੰਜਾਬੀ ਅਰਥ" },
];
type Panel = "pdf" | "video" | "options" | "jaap" | "bookmarks" | "feedback" | "about" | null;

interface Prefs {
  showRoman: boolean;
  scriptMode: ScriptMode;
  dailyGoal: number;
  meaningLang: MeaningLang;
  fontStep: number; // 0..3
  scrollSpeed: number; // 0 slow, 1 medium, 2 fast
  reminderOn: boolean;
  reminderTime: string; // "HH:MM"
  listenSpeed: number; // 0 slow, 1 normal
  listenVoice: string; // voice name, "" = auto best voice
}

const MEANING_OPTIONS: { value: MeaningLang; label: string }[] = [
  { value: "off", label: "Path only · recite (no arth)" },
  { value: "hi", label: "हिंदी अर्थ" },
  { value: "en", label: "English meaning" },
  { value: "hi-en", label: "हिंदी + English mix (both arth)" },
  { value: "pa", label: "ਪੰਜਾਬੀ ਅਰਥ" },
];

const COUNTER_KEY = "hanuman-chalisa-counter";
const PREFS_KEY = "hanuman-chalisa-prefs";
const JAAP_KEY = "hanuman-chalisa-jaap";
const SIYA_JAAP_KEY = "hanuman-chalisa-siya-jaap";
const FLOAT_HIDDEN_KEY = "hanuman-chalisa-float-hidden";
const RATING_KEY = "hanuman-chalisa-rating";
const BANNER_IMAGES = [
  { src: hanumanImg, alt: "Baby Hanuman ji sitting in namaste with his gada and diya lamps, soft saffron illustration" },
  { src: banner2Img, alt: "Baby Hanuman ji smiling with his golden gada, marigolds and diya lamps" },
  { src: banner3Img, alt: "Hanuman ji blessing, with temple, river and diya lamps at sunrise" },
];
const BOOKMARKS_KEY = "hanuman-chalisa-bookmarks";
const REMINDER_DISMISSED_KEY = "hanuman-chalisa-reminder-dismissed";
const FONT_SIZES = ["1.125rem", "1.3rem", "1.5rem", "1.75rem"];
const SCROLL_SPEEDS = [0.55, 1.05, 1.8]; // px per animation frame
const MALA = 108;
const LISTEN_RATES = [0.76, 0.88]; // slow, normal — calm recitation pace

// Score a device voice so Listen picks the most natural one available.
// Voice quality depends on the phone/browser; neural/online voices from
// Google and Microsoft and Apple's Hindi voice sound far better than the
// plain default, so they rank highest.
function voiceScore(voice: SpeechSynthesisVoice, lang: string): number {
  const name = voice.name.toLowerCase();
  const voiceLang = voice.lang.toLowerCase().replace("_", "-");
  let score = 0;
  if (voiceLang === lang.toLowerCase()) score += 40;
  else if (voiceLang.startsWith(lang.slice(0, 2).toLowerCase())) score += 25;
  else return -1;
  if (name.includes("natural") || name.includes("neural")) score += 30;
  if (name.includes("online")) score += 18;
  if (name.includes("google")) score += 22;
  if (name.includes("microsoft")) score += 16;
  if (name.includes("premium") || name.includes("enhanced")) score += 14;
  if (name.includes("swara") || name.includes("lekha")) score += 12;
  if (name.includes("madhur") || name.includes("heera") || name.includes("ravi")) score += 8;
  if (!voice.localService) score += 6; // online voices are usually clearer
  if (voice.default) score += 2;
  return score;
}

function pickVoice(
  voices: SpeechSynthesisVoice[],
  lang: string,
  preferredName: string,
): SpeechSynthesisVoice | undefined {
  const ranked = voices
    .map((voice) => ({ voice, score: voiceScore(voice, lang) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score);
  if (preferredName) {
    const chosen = ranked.find((entry) => entry.voice.name === preferredName);
    if (chosen) return chosen.voice;
  }
  return ranked[0]?.voice;
}

function voiceLabel(voice: SpeechSynthesisVoice): string {
  return voice.name
    .replace(/^Microsoft\s+/i, "")
    .replace(/^Google\s+/i, "Google ")
    .replace(/\s*Online\s*\(Natural\)/i, " (natural)")
    .replace(/\s*-\s*(Hindi|English)\s*\(India\)/i, "")
    .trim();
}

// All 43 verses in reciting order, each tagged with its section.
const ALL_VERSES: { verse: Verse; section: string }[] = [
  ...openingDohas.map((verse) => ({ verse, section: "॥ दोहा ॥" })),
  ...chaupais.map((verse) => ({ verse, section: "॥ चौपाई ॥" })),
  { verse: closingDoha, section: "॥ दोहा ॥" },
];
const FALLBACK_ENTRY = { verse: closingDoha, section: "॥ दोहा ॥" };

function verseTitle(verse: Verse): string {
  if (verse.label.startsWith("Doha")) return verse.label;
  if (verse.label === "Closing doha") return "Closing doha";
  return `Chaupai ${verse.label}`;
}

function badgeText(verse: Verse): string {
  if (verse.label.startsWith("Doha")) return verse.label.replace("Doha ", "D");
  if (verse.label === "Closing doha") return "॥";
  return verse.label;
}

function loadPrefs(): Prefs {
  const defaults: Prefs = {
    showRoman: true,
    scriptMode: "both",
    dailyGoal: 1,
    meaningLang: "hi",
    fontStep: 1,
    scrollSpeed: 0,
    reminderOn: false,
    reminderTime: "07:00",
    listenSpeed: 1,
    listenVoice: "",
  };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<Prefs>;
      return {
        showRoman: parsed.showRoman ?? defaults.showRoman,
        scriptMode: SCRIPT_OPTIONS.some((o) => o.value === parsed.scriptMode)
          ? (parsed.scriptMode as ScriptMode)
          : parsed.showRoman === false
            ? "hi"
            : "both",
        dailyGoal: GOAL_OPTIONS.includes(parsed.dailyGoal ?? 0)
          ? (parsed.dailyGoal as number)
          : defaults.dailyGoal,
        meaningLang: MEANING_OPTIONS.some((o) => o.value === parsed.meaningLang)
          ? (parsed.meaningLang as MeaningLang)
          : defaults.meaningLang,
        fontStep: Math.min(3, Math.max(0, parsed.fontStep ?? defaults.fontStep)),
        scrollSpeed: Math.min(
          SCROLL_SPEEDS.length - 1,
          Math.max(0, parsed.scrollSpeed ?? defaults.scrollSpeed),
        ),
        reminderOn: parsed.reminderOn ?? defaults.reminderOn,
        reminderTime:
          typeof parsed.reminderTime === "string" &&
          /^\d{2}:\d{2}$/.test(parsed.reminderTime)
            ? parsed.reminderTime
            : defaults.reminderTime,
        listenSpeed: parsed.listenSpeed === 0 ? 0 : 1,
        listenVoice:
          typeof parsed.listenVoice === "string" ? parsed.listenVoice : "",
      };
    }
  } catch {
    // fall through to defaults
  }
  return defaults;
}

interface JaapState {
  day: string;
  count: number;
  rounds: number;
}

function loadJaap(today: string, key: string = JAAP_KEY): JaapState {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<JaapState>;
      if (parsed.day === today) {
        return {
          day: today,
          count: Math.min(MALA - 1, Math.max(0, parsed.count ?? 0)),
          rounds: Math.max(0, parsed.rounds ?? 0),
        };
      }
    }
  } catch {
    // fall through
  }
  return { day: today, count: 0, rounds: 0 };
}

// Individual counter: each person's own counts live on their device,
// one entry per local day, so everyone counts separately.
type DayCounts = Record<string, number>;

function loadLocalCounter(): DayCounts {
  try {
    const raw = localStorage.getItem(COUNTER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const counts: DayCounts = {};
        for (const [day, count] of Object.entries(parsed)) {
          if (
            /^\d{4}-\d{2}-\d{2}$/.test(day) &&
            typeof count === "number" &&
            count > 0
          ) {
            counts[day] = Math.floor(count);
          }
        }
        return counts;
      }
    }
  } catch {
    // fall through
  }
  return {};
}

function localCounterStats(counts: DayCounts, today: string) {
  const days = Object.keys(counts).sort().reverse();
  const totalCount = days.reduce((sum, day) => sum + (counts[day] ?? 0), 0);
  // Streak: consecutive days with count > 0 ending today, or yesterday if
  // today has no recitation yet (the streak is still alive).
  let streakDays = 0;
  const cursor = new Date(`${today}T00:00:00`);
  if ((counts[today] ?? 0) === 0) cursor.setDate(cursor.getDate() - 1);
  while ((counts[localDayKey(cursor)] ?? 0) > 0) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return {
    todayCount: counts[today] ?? 0,
    totalCount,
    streakDays,
    history: days
      .filter((day) => (counts[day] ?? 0) > 0)
      .slice(0, 7)
      .map((day) => ({ day, count: counts[day] ?? 0 })),
  };
}

function loadBookmarks(): number[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (n): n is number =>
              typeof n === "number" && n >= 0 && n < ALL_VERSES.length,
          )
          .sort((a, b) => a - b);
      }
    }
  } catch {
    // fall through
  }
  return [];
}


type IconName = "book" | "download" | "video" | "mala" | "bookmark" | "sliders" | "bell" | "chat" | "menu" | "close" | "chevron" | "chevronDown" | "chevronLeft" | "chevronRight" | "volume" | "check" | "share" | "list" | "card" | "play" | "pause" | "restart" | "flame" | "target" | "sparkles" | "trophy" | "info";
const ICON_PATHS: Record<IconName, ReactNode> = {
  book: (<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></>),
  download: (<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>),
  video: (<><polygon points="6 3 20 12 6 21 6 3" /></>),
  mala: (<><circle cx="12" cy="12" r="9" strokeDasharray="0.1 4.2" strokeLinecap="round" strokeWidth="3" /><circle cx="12" cy="21" r="1.6" fill="currentColor" stroke="none" /></>),
  bookmark: (<><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" /></>),
  sliders: (<><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></>),
  bell: (<><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>),
  chat: (<><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></>),
  menu: (<><line x1="4" y1="7" x2="20" y2="7" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="17" x2="14" y2="17" /></>),
  close: (<><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>),
  chevron: (<><polyline points="9 18 15 12 9 6" /></>),
  chevronDown: (<><polyline points="6 9 12 15 18 9" /></>),
  chevronLeft: (<><polyline points="15 18 9 12 15 6" /></>),
  chevronRight: (<><polyline points="9 18 15 12 9 6" /></>),
  volume: (<><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" /></>),
  check: (<><polyline points="20 6 9 17 4 12" /></>),
  share: (<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></>),
  list: (<><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></>),
  card: (<><rect x="3" y="5" width="18" height="14" rx="3" /><line x1="3" y1="10" x2="21" y2="10" /></>),
  play: (<><polygon points="6 3 20 12 6 21 6 3" /></>),
  pause: (<><line x1="8" y1="5" x2="8" y2="19" /><line x1="16" y1="5" x2="16" y2="19" /></>),
  restart: (<><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /></>),
  flame: (<><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" /></>),
  target: (<><circle cx="12" cy="12" r="10" /><circle cx="12" cy="12" r="6" /><circle cx="12" cy="12" r="2" /></>),
  sparkles: (<><path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" /></>),
  info: (<><circle cx="12" cy="12" r="10" /><line x1="12" y1="11" x2="12" y2="16" /><line x1="12" y1="8" x2="12.01" y2="8" /></>),
  trophy: (<><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" /><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" /><path d="M4 22h16" /><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" /><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" /><path d="M18 2H6v7a6 6 0 0 0 12 0V2z" /></>),
};
function Icon({ name, size = 22, strokeWidth = 1.8 }: { name: IconName; size?: number; strokeWidth?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {ICON_PATHS[name]}
    </svg>
  );
}

// Number that smoothly counts up/down to its new value (instant if the
// user prefers reduced motion).
function AnimatedNumber({ value, className }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  useEffect(() => {
    const from = fromRef.current;
    if (from === value) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      fromRef.current = value;
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const duration = 550;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
      else fromRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span key={value} className={`count-pop inline-block ${className ?? ""}`}>
      {display}
    </span>
  );
}

export function App() {
  const queryClient = useQueryClient();
  const today = localDayKey();
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState<Panel>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const openView = (view: Panel) => {
    setPanel(view);
    setMenuOpen(false);
    setAutoScroll(false);
    window.scrollTo({ top: 0 });
  };
  const [versePickerOpen, setVersePickerOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [current, setCurrent] = useState(0); // index into ALL_VERSES
  const [focusMode, setFocusMode] = useState(false);
  const [autoScroll, setAutoScroll] = useState(false);
  const [jaap, setJaap] = useState<JaapState>(() => loadJaap(today));
  const [siyaJaap, setSiyaJaap] = useState<JaapState>(() => loadJaap(today, SIYA_JAAP_KEY));
  const [jaapMode, setJaapMode] = useState<"hanuman" | "siya">("hanuman");
  const activeJaap = jaapMode === "siya" ? siyaJaap : jaap;
  const setActiveJaap = jaapMode === "siya" ? setSiyaJaap : setJaap;
  const [todayInfoOpen, setTodayInfoOpen] = useState(false);
  const todayInfoRef = useRef<HTMLDivElement>(null);
  const [floatHidden, setFloatHidden] = useState(() => {
    try { return localStorage.getItem(FLOAT_HIDDEN_KEY) === "1"; } catch { return false; }
  });
  const [bannerIndex, setBannerIndex] = useState(0);
  const [localCounter, setLocalCounter] = useState<DayCounts>(loadLocalCounter);
  const [jaapNotice, setJaapNotice] = useState("");
  const [bookmarks, setBookmarks] = useState<number[]>(loadBookmarks);
  const [reminderDismissed, setReminderDismissed] = useState(() => {
    try {
      return localStorage.getItem(REMINDER_DISMISSED_KEY) === today;
    } catch {
      return false;
    }
  });
  const touchStartX = useRef<number | null>(null);
  // Arth choice to restore when "Path only" is switched back off, so a
  // Hindi+English mix selection is not lost by toggling recite mode.
  const lastArth = useRef<MeaningLang>("hi");
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const [speakingLine, setSpeakingLine] = useState<number | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const speechToken = useRef(0);
  const speechTimer = useRef<number | null>(null);
  const speaking = speakingIndex !== null;
  const [celebrate, setCelebrate] = useState(0);
  const [petals, setPetals] = useState(0);
  const [feedbackName, setFeedbackName] = useState("");
  const [feedbackMessage, setFeedbackMessage] = useState("");
  const [feedbackError, setFeedbackError] = useState("");
  const [feedbackNotice, setFeedbackNotice] = useState("");
  const [pdfScript, setPdfScript] = useState<ScriptMode>("both");
  const [pdfArth, setPdfArth] = useState<MeaningLang>("hi");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfNotice, setPdfNotice] = useState("");
  const [pdfError, setPdfError] = useState("");
  const [appRating, setAppRating] = useState(() => {
    try {
      const n = Number(localStorage.getItem(RATING_KEY));
      return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0;
    } catch { return 0; }
  });
  const [ratingThanks, setRatingThanks] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // storage unavailable; prefs just won't persist
    }
  }, [prefs]);

  useEffect(() => {
    try {
      localStorage.setItem(JAAP_KEY, JSON.stringify(jaap));
    } catch {
      // ignore
    }
  }, [jaap]);

  useEffect(() => {
    try {
      localStorage.setItem(SIYA_JAAP_KEY, JSON.stringify(siyaJaap));
    } catch {
      // ignore
    }
  }, [siyaJaap]);

  useEffect(() => {
    try {
      localStorage.setItem(FLOAT_HIDDEN_KEY, floatHidden ? "1" : "0");
    } catch {
      // ignore
    }
  }, [floatHidden]);

  useEffect(() => {
    try {
      localStorage.setItem(COUNTER_KEY, JSON.stringify(localCounter));
    } catch {
      // ignore
    }
  }, [localCounter]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  // Always clear the celebration (the floating "+1" badge) on a timer.
  // It used to clear only when the flower animation ended, but on phones
  // with Reduce Motion on, animations are disabled, that event never
  // fires, and the +1 badge stayed stuck over "Recitations Today".
  useEffect(() => {
    if (celebrate === 0) return;
    const t = setTimeout(() => setCelebrate(0), 1300);
    return () => clearTimeout(t);
  }, [celebrate]);

  // Flower petals get their OWN longer timer. They used to share the
  // 1.3s +1-badge timer above, so the petals were removed mid-fall
  // (their fall takes ~3.4s with delays) and on iPhone they were
  // barely seen. Never clear them from animationend either: that
  // event bubbles from the first petal and may not fire on iOS.
  useEffect(() => {
    if (petals === 0) return;
    const t = setTimeout(() => setPetals(0), 3700);
    return () => clearTimeout(t);
  }, [petals]);

  // Slow banner rotation (skipped when the user prefers reduced motion).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(
      () => setBannerIndex((i) => (i + 1) % BANNER_IMAGES.length),
      6500,
    );
    return () => clearInterval(t);
  }, []);

  // Close the "Today" info tooltip on tap/click outside it.
  useEffect(() => {
    if (!todayInfoOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!todayInfoRef.current?.contains(e.target as Node)) {
        setTodayInfoOpen(false);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [todayInfoOpen]);

  useEffect(() => {
    if (panel === "pdf") {
      setPdfScript(prefs.scriptMode);
      setPdfArth(prefs.meaningLang);
    }
  }, [panel, prefs.scriptMode, prefs.meaningLang]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  // Load device voices (they often arrive async via voiceschanged).
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () =>
      window.speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);

  const stopListening = () => {
    speechToken.current += 1;
    if (speechTimer.current !== null) {
      window.clearTimeout(speechTimer.current);
      speechTimer.current = null;
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingIndex(null);
    setSpeakingLine(null);
  };

  // Moving to another verse stops the voice; starting Listen on the
  // current verse does not.
  useEffect(() => {
    if (speakingIndex !== null && speakingIndex !== current) stopListening();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  // Stop the voice when leaving the page.
  useEffect(() => () => {
    speechToken.current += 1;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }, []);

  const stats = useQuery({
    queryKey: ["stats", today],
    queryFn: () => api.getStats({ today }),
  });

  const adjust = useMutation({
    mutationFn: (delta: 1 | -1) => api.adjustCount({ today, delta }),
    onSuccess: (data, delta) => {
      queryClient.setQueryData(["stats", today], data);
      if (delta === 1) {
        setCelebrate((c) => c + 1);
      setPetals((c) => c + 1);
        setPetals((c) => c + 1);
        navigator.vibrate?.([30, 50, 30]);
      }
      setNotice(
        delta === 1
          ? `Jai Hanuman! ${data.todayCount} ${data.todayCount === 1 ? "recitation" : "recitations"} today.`
          : "One recitation removed from today.",
      );
    },
    onError: () => setNotice("Could not save. Please try again."),
  });

  const resetToday = useMutation({
    mutationFn: () => api.resetToday({ today }),
    onSuccess: (data) => {
      queryClient.setQueryData(["stats", today], data);
      setConfirmReset(false);
      setNotice("Today's recitation count is reset to 0.");
    },
    onError: () => setNotice("Could not reset. Please try again."),
  });

  const feedback = useQuery({
    queryKey: ["feedback"],
    queryFn: () => api.listFeedback({}),
  });

  const submitFeedback = useMutation({
    mutationFn: () =>
      api.submitFeedback({
        name: feedbackName.trim() || undefined,
        message: feedbackMessage.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback"] });
      setFeedbackMessage("");
      setFeedbackError("");
      setFeedbackNotice("Thank you! Your suggestion is saved below on this device. 🙏");
    },
    onError: (error) =>
      setFeedbackError(
        error instanceof Error
          ? error.message
          : "Could not save. Please try again.",
      ),
  });

  const deleteFeedback = useMutation({
    mutationFn: (id: number) => api.deleteFeedback({ id }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["feedback"] }),
    onError: () => setFeedbackError("Could not remove that suggestion."),
  });

  // Everyone has their own individual counter, kept on their own device.
  const useDeviceCounter = stats.data?.counterMode === "device";
  const deviceStats = localCounterStats(localCounter, today);
  const todayCount = useDeviceCounter
    ? deviceStats.todayCount
    : (stats.data?.todayCount ?? 0);
  const streakDays = useDeviceCounter
    ? deviceStats.streakDays
    : (stats.data?.streakDays ?? 0);
  const totalCount = useDeviceCounter
    ? deviceStats.totalCount
    : (stats.data?.totalCount ?? 0);
  const historyRows = useDeviceCounter
    ? deviceStats.history
    : (stats.data?.history ?? []);

  const handleAdjust = (delta: 1 | -1) => {
    if (!useDeviceCounter) {
      adjust.mutate(delta);
      return;
    }
    const next = Math.max(0, (localCounter[today] ?? 0) + delta);
    setLocalCounter((counts) => ({ ...counts, [today]: next }));
    if (delta === 1) {
      setCelebrate((c) => c + 1);
      navigator.vibrate?.([30, 50, 30]);
    }
    setNotice(
      delta === 1
        ? `Jai Hanuman! ${next} ${next === 1 ? "recitation" : "recitations"} today.`
        : "One recitation removed from today.",
    );
  };

  const handleReset = () => {
    if (!useDeviceCounter) {
      resetToday.mutate();
      return;
    }
    setLocalCounter((counts) => ({ ...counts, [today]: 0 }));
    setConfirmReset(false);
    setNotice("Today's recitation count is reset to 0.");
  };
  const verseFontSize = FONT_SIZES[prefs.fontStep] ?? FONT_SIZES[1];
  const currentEntry = ALL_VERSES[current] ?? FALLBACK_ENTRY;
  const progressPct = Math.round(((current + 1) / ALL_VERSES.length) * 100);

  // Gentle in-app reminder: after the chosen time, if nothing counted yet.
  const nowHHMM = `${String(new Date().getHours()).padStart(2, "0")}:${String(
    new Date().getMinutes(),
  ).padStart(2, "0")}`;
  const showReminder =
    prefs.reminderOn &&
    !reminderDismissed &&
    stats.isSuccess &&
    todayCount === 0 &&
    nowHHMM >= prefs.reminderTime;

  const goToVerse = (index: number, scroll = false) => {
    const clamped = Math.min(ALL_VERSES.length - 1, Math.max(0, index));
    setCurrent(clamped);
    if (scroll) {
      window.setTimeout(() => {
        document
          .getElementById(`verse-${clamped}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 80);
    }
  };

  // Arrow keys move through verses in one-by-one mode.
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") goToVerse(current + 1);
      if (e.key === "ArrowLeft") goToVerse(current - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusMode, current]);

  // Auto-scroll the full path hands-free; the verse crossing the middle of
  // the screen becomes the highlighted current verse.
  useEffect(() => {
    if (!autoScroll || focusMode) return;
    let raf = 0;
    const speed = SCROLL_SPEEDS[prefs.scrollSpeed] ?? SCROLL_SPEEDS[0]!;
    // The shell may scroll an inner container instead of the window, so
    // find whichever element actually scrolls this page.
    const findScroller = (): HTMLElement => {
      const se = document.scrollingElement as HTMLElement | null;
      if (se && se.scrollHeight > se.clientHeight + 4) return se;
      const candidates = Array.from(
        document.querySelectorAll<HTMLElement>("*"),
      ).filter((el) => {
        if (el.scrollHeight <= el.clientHeight + 4 || el.clientHeight < 200)
          return false;
        const overflowY = getComputedStyle(el).overflowY;
        return overflowY === "auto" || overflowY === "scroll";
      });
      candidates.sort((a, b) => b.scrollHeight - a.scrollHeight);
      return candidates[0] ?? se ?? document.documentElement;
    };
    const scroller = findScroller();
    const step = () => {
      scroller.scrollTop += speed;
      const atBottom =
        scroller.scrollTop + scroller.clientHeight >=
        scroller.scrollHeight - 4;
      if (atBottom) {
        setAutoScroll(false);
        return;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const index = Number(entry.target.id.replace("verse-", ""));
            if (!Number.isNaN(index)) setCurrent(index);
          }
        }
      },
      { rootMargin: "-42% 0px -52% 0px" },
    );
    document
      .querySelectorAll("[id^='verse-']")
      .forEach((el) => observer.observe(el));

    const startedAt = Date.now();
    const stop = () => {
      // Ignore the tap that started it (and any jitter right after).
      if (Date.now() - startedAt > 700) setAutoScroll(false);
    };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("wheel", stop);
      window.removeEventListener("touchmove", stop);
    };
  }, [autoScroll, focusMode, prefs.scrollSpeed]);

  const toggleBookmark = (index: number) => {
    setBookmarks((prev) =>
      prev.includes(index)
        ? prev.filter((b) => b !== index)
        : [...prev, index].sort((a, b) => a - b),
    );
  };

  const tapJaap = () => {
    navigator.vibrate?.(10);
    setActiveJaap((prev) => {
      const next = prev.count + 1;
      if (next >= MALA) {
        setJaapNotice(
          `🙏 One mala complete! ${prev.rounds + 1} ${prev.rounds + 1 === 1 ? "round" : "rounds"} today.`,
        );
        navigator.vibrate?.([40, 60, 40]);
        return { ...prev, count: 0, rounds: prev.rounds + 1 };
      }
      setJaapNotice("");
      return { ...prev, count: next };
    });
  };

  // Speak a verse line by line with a short pause between lines, using
  // the best natural voice on the device (Hindi for the Devanagari path,
  // Indian English for the English-letter path).
  const speakLines = (lines: string[], lang: string, index: number | null) => {
    const voice = pickVoice(
      voices.length ? voices : window.speechSynthesis.getVoices(),
      lang,
      prefs.listenVoice,
    );
    const token = ++speechToken.current;
    window.speechSynthesis.cancel();
    window.speechSynthesis.resume();
    setSpeakingIndex(index);
    const speakLine = (lineIndex: number) => {
      if (speechToken.current !== token) return;
      if (lineIndex >= lines.length) {
        setSpeakingIndex(null);
        setSpeakingLine(null);
        return;
      }
      setSpeakingLine(lineIndex);
      const utter = new SpeechSynthesisUtterance(lines[lineIndex]);
      utter.lang = lang;
      if (voice) utter.voice = voice;
      utter.rate = LISTEN_RATES[prefs.listenSpeed] ?? LISTEN_RATES[1]!;
      utter.pitch = 0.96;
      utter.volume = 1;
      const next = () => {
        if (speechToken.current !== token) return;
        speechTimer.current = window.setTimeout(
          () => speakLine(lineIndex + 1),
          380,
        );
      };
      utter.onend = next;
      utter.onerror = (event) => {
        if (event.error === "canceled" || event.error === "interrupted") return;
        next();
      };
      window.speechSynthesis.speak(utter);
    };
    speakLine(0);
    return voice;
  };

  const toggleListen = (verse: Verse, index: number) => {
    if (!("speechSynthesis" in window)) {
      setNotice("Listening is not supported on this device.");
      return;
    }
    if (speakingIndex === index) {
      stopListening();
      return;
    }
    setCurrent(index);
    if (prefs.scriptMode === "en") {
      speakLines([...verse.roman], "en-IN", index);
    } else {
      speakLines([...verse.hindi], "hi-IN", index);
    }
  };

  const testVoice = () => {
    if (!("speechSynthesis" in window)) {
      setNotice("Listening is not supported on this device.");
      return;
    }
    if (speaking) {
      stopListening();
      return;
    }
    if (prefs.scriptMode === "en") {
      speakLines(["Jai Hanuman gyan gun sagar"], "en-IN", -1);
    } else {
      speakLines(["जय हनुमान ज्ञान गुन सागर।"], "hi-IN", -1);
    }
  };

  // Voices offered in Reading Options for the current script.
  const listenLang = prefs.scriptMode === "en" ? "en-IN" : "hi-IN";
  const listenVoices = voices
    .map((voice) => ({ voice, score: voiceScore(voice, listenLang) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((entry) => entry.voice);
  const activeVoice = pickVoice(voices, listenLang, prefs.listenVoice);

  const meaningText = (verse: Verse, lang: "hi" | "en" | "pa"): string =>
    lang === "hi"
      ? (meaningsHi[verse.label] ?? verse.meaning)
      : lang === "pa"
        ? (meaningsPa[verse.label] ?? verse.meaning)
        : verse.meaning;

  // Share the web app itself — WhatsApp first (devotional content
  // spreads family to family there), native share sheet when available.
  const shareMessage =
    "🙏 Listen to Hanuman Chalisa online for free.\n" +
    "Visit: https://www.hanumanchalisapath.online/";
  const handleShareWhatsApp = () => {
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };
  const canNativeShare =
    typeof navigator !== "undefined" && "share" in navigator;
  const handleShareNative = async () => {
    try {
      await navigator.share({
        title: "Hanuman Chalisa Online",
        text: shareMessage,
        url: "https://www.hanumanchalisapath.online/",
      });
    } catch {
      // Person closed the share sheet, or sharing is unavailable —
      // the WhatsApp button beside it still works.
    }
  };

  // Download / share the full path as a PDF, using the script and arth
  // choices picked in the PDF panel. Built on the device (see pdf.ts).
  const handlePdf = async (share: boolean) => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfNotice("");
    setPdfError("");
    try {
      const arthLangs: ("hi" | "en" | "pa")[] =
        pdfArth === "off"
          ? []
          : pdfArth === "hi-en"
            ? ["hi", "en"]
            : [pdfArth];
      const verses: PdfVerse[] = ALL_VERSES.map((entry) => ({
        title: verseTitle(entry.verse),
        badge: badgeText(entry.verse),
        section: entry.section,
        hindi: pdfScript === "en" ? null : entry.verse.hindi,
        roman: pdfScript === "hi" ? null : entry.verse.roman,
        meanings: arthLangs.map((lang) => ({
          lang,
          label:
            lang === "hi" ? "अर्थ:" : lang === "pa" ? "ਅਰਥ:" : "Meaning:",
          text: meaningText(entry.verse, lang),
        })),
      }));
      const scriptLabel =
        pdfScript === "hi"
          ? "Hindi path"
          : pdfScript === "en"
            ? "path in English letters"
            : "Hindi + English path";
      const arthLabel =
        pdfArth === "off"
          ? "path only"
          : pdfArth === "hi-en"
            ? "with Hindi + English arth"
            : pdfArth === "hi"
              ? "with Hindi arth"
              : pdfArth === "pa"
                ? "with Punjabi arth"
                : "with English meaning";
      const blob = await generateChalisaPdf({
        verses,
        imageSrc: hanumanImg,
        subtitle: `By Goswami Tulsidas · ${scriptLabel} · ${arthLabel}`,
      });
      const file = new File([blob], "hanuman-chalisa.pdf", {
        type: "application/pdf",
      });
      if (share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Shri Hanuman Chalisa",
          text: "Shri Hanuman Chalisa — full path PDF 🙏",
        });
        setPdfNotice("PDF shared 🙏 Jai Hanuman!");
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "hanuman-chalisa.pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        setPdfNotice(
          share
            ? "Sharing is not available here, so the PDF was downloaded instead. You can send the file from your downloads."
            : "PDF downloaded 🙏 You will find hanuman-chalisa.pdf in your downloads.",
        );
      }
    } catch (error) {
      // The person closed the share sheet — not an error.
      if (error instanceof DOMException && error.name === "AbortError") {
        setPdfNotice("");
      } else {
        setPdfError("The PDF could not be made on this device. Please try again.");
      }
    } finally {
      setPdfBusy(false);
    }
  };

  const openPdfPanel = () => openView("pdf");

  const meaningPara = (verse: Verse, lang: "hi" | "en" | "pa", large = false) => (
    <p
      lang={lang}
      className={`mt-2 leading-relaxed text-[var(--text)] opacity-85 ${
        large ? "text-lg" : "text-base"
      } ${
        lang === "hi" ? "font-devanagari" : lang === "pa" ? "font-gurmukhi" : ""
      }`}
    >
      <span className="font-semibold text-[var(--maroon)]">
        {lang === "hi"
          ? "अर्थ: "
          : lang === "pa"
            ? "ਅਰਥ: "
            : "Meaning: "}
      </span>
      {meaningText(verse, lang)}
    </p>
  );

  const verseBody = (verse: Verse, large = false, index?: number) => {
    const lineClass = (line: number) =>
      speakingIndex === index && speakingLine === line
        ? "speaking-line rounded-lg bg-[var(--tint)] px-1.5 -mx-1.5 text-[var(--maroon)]"
        : "px-1.5 -mx-1.5";
    return (
    <>
      {prefs.scriptMode !== "en" && (
        <p
          lang="hi"
          className="font-devanagari leading-relaxed text-[var(--text)]"
          style={{ fontSize: large ? "clamp(1.4rem, 5.5vw, 1.85rem)" : verseFontSize }}
        >
          <span className={lineClass(0)}>{verse.hindi[0]}</span>
          <br />
          <span className={lineClass(1)}>{verse.hindi[1]}</span>
        </p>
      )}
      {prefs.scriptMode !== "hi" && (
        <p
          className={
            prefs.scriptMode === "en"
              ? "leading-relaxed text-[var(--text)]"
              : `mt-1.5 leading-relaxed text-[var(--dim)] ${large ? "text-lg" : "text-base"}`
          }
          style={
            prefs.scriptMode === "en"
              ? { fontSize: large ? "clamp(1.25rem, 4.8vw, 1.6rem)" : verseFontSize }
              : undefined
          }
        >
          <span className={prefs.scriptMode === "en" ? lineClass(0) : undefined}>{verse.roman[0]}</span>
          <br />
          <span className={prefs.scriptMode === "en" ? lineClass(1) : undefined}>{verse.roman[1]}</span>
        </p>
      )}
      {prefs.meaningLang === "hi-en" ? (
        <>
          {meaningPara(verse, "hi", large)}
          {meaningPara(verse, "en", large)}
        </>
      ) : (
        prefs.meaningLang !== "off" &&
        meaningPara(verse, prefs.meaningLang, large)
      )}
    </>
    );
  };

  const listenButton = (index: number) => {
    const entry = ALL_VERSES[index] ?? FALLBACK_ENTRY;
    const isSpeaking = speakingIndex === index;
    return (
      <button
        type="button"
        aria-pressed={isSpeaking}
        aria-label={`${isSpeaking ? "Stop listening to" : "Listen to"} ${verseTitle(entry.verse)}`}
        onClick={(e) => {
          e.stopPropagation();
          toggleListen(entry.verse, index);
        }}
        className={`flex h-11 w-10 shrink-0 items-center justify-center rounded-full transition-all active:scale-95 sm:w-11 ${
          isSpeaking
            ? "bg-[var(--accent)] text-[var(--on-accent)] shadow-[0_6px_16px_-6px_var(--accent)]"
            : "text-[var(--dim)] opacity-70 hover:bg-[var(--tint)] hover:text-[var(--accent)] hover:opacity-100"
        }`}
      >
        {isSpeaking ? (
          <span aria-hidden="true" className="eq-bars"><span /><span /><span /></span>
        ) : (
          <Icon name="volume" size={20} />
        )}
      </button>
    );
  };

  const bookmarkButton = (index: number) => {
    const marked = bookmarks.includes(index);
    const entry = ALL_VERSES[index] ?? FALLBACK_ENTRY;
    return (
      <button
        type="button"
        aria-pressed={marked}
        aria-label={`${marked ? "Remove bookmark from" : "Bookmark"} ${verseTitle(entry.verse)}`}
        onClick={(e) => {
          e.stopPropagation();
          toggleBookmark(index);
        }}
        className={`flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-2xl sm:w-11 ${
          marked ? "text-[var(--accent)]" : "text-[var(--dim)] opacity-60"
        }`}
      >
        <span aria-hidden="true">{marked ? "★" : "☆"}</span>
      </button>
    );
  };

  const panelButton = (
    id: Exclude<Panel, null>,
    icon: IconName,
    title: string,
    subtitle: string,
  ) =>
    panel === id ? (
      <div className="flex items-center gap-3 px-4 pb-1 pt-4 sm:px-6 sm:pt-5">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--tint)] text-[var(--accent)]"><Icon name={icon} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-xl font-bold">{title}</span>
          <span className="block text-[15px] leading-snug text-[var(--dim)]">{subtitle}</span>
        </span>
      </div>
    ) : null;

  // Menu is grouped by category (Option B, approved 2027-01-01) so a
  // future feature can simply be added to its group below.
  type NavItem = { view: Panel; icon: IconName; label: string; sub: string; counter?: boolean };
  const NAV_GROUPS: { heading: string; items: NavItem[] }[] = [
    {
      heading: "Read",
      items: [
        { view: null, icon: "book", label: "Read the Path", sub: "Doha & Chaupais" },
        { view: null, icon: "check", label: "Recitation Counter", sub: `Today: ${todayCount} · tap to count`, counter: true },
        { view: "jaap", icon: "mala", label: "Jaap Mala", sub: "108 Jaap Counter" },
      ],
    },
    {
      heading: "Tools",
      items: [
        { view: "pdf", icon: "download", label: "Download PDF", sub: "Save path on your phone" },
        { view: "video", icon: "video", label: "Watch Full Video", sub: "Whole Chalisa in one video" },
        { view: "bookmarks", icon: "bookmark", label: "Bookmarks", sub: bookmarks.length ? `${bookmarks.length} saved` : "Your saved verses" },
      ],
    },
    {
      heading: "Settings",
      items: [
        { view: "options", icon: "sliders", label: "Reading Options", sub: "Arth, Text Size, Listen Voice" },
        { view: "options", icon: "bell", label: "Reminder", sub: prefs.reminderOn ? `Daily at ${prefs.reminderTime}` : "Daily path reminder" },
        { view: "feedback", icon: "chat", label: "Feedback", sub: "Tell us what else you want" },
        { view: "about", icon: "info", label: "About", sub: "Little Heart Studio" },
      ],
    },
  ];

  const switchRow = (
    label: string,
    checked: boolean,
    onToggle: () => void,
  ) => (
    <div className="flex items-center justify-between gap-3">
      <span className="text-base">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={onToggle}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${
          checked ? "bg-[var(--accent)]" : "bg-[var(--border)]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${
            checked ? "left-7" : "left-1"
          }`}
        />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-20 h-[env(safe-area-inset-top)] bg-[var(--bg)]" />

      {/* Top bar with hamburger menu */}
      <header className="sticky top-0 z-30 bg-[var(--bg)]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-[42rem] items-center gap-2 px-4 sm:px-6 md:h-16 md:max-w-[52rem] lg:max-w-[64rem]">
          <button type="button" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}
            className="flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-[var(--surface)] px-3 text-[15px] font-semibold shadow-[var(--card-shadow)] transition-all duration-200 hover:-translate-y-px hover:shadow-[0_14px_28px_-12px_rgba(180,83,9,0.45)] active:scale-95 sm:px-4">
            <Icon name="menu" size={20} /> Menu
          </button>
          <button type="button" onClick={() => openView(null)} className="min-w-0 flex-1 truncate text-left text-base font-bold sm:text-[17px] md:text-lg">
            Hanuman Chalisa
          </button>
          <div ref={todayInfoRef} className="relative flex shrink-0 items-center gap-1"
            onMouseEnter={() => setTodayInfoOpen(true)}
            onMouseLeave={() => setTodayInfoOpen(false)}>
            <button type="button" onClick={() => openView(null)} aria-label={`Today ${todayCount} recitations. Go to path`}
              className="shrink-0 whitespace-nowrap rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] px-3 py-1.5 text-sm font-bold text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent)] sm:px-3.5">
              Today: {todayCount}
            </button>
            <button type="button" aria-label="What does Today mean?"
              aria-expanded={todayInfoOpen} aria-describedby="today-info-tip"
              onClick={() => setTodayInfoOpen((o) => !o)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--dim)] transition-colors hover:text-[var(--accent)]">
              <Icon name="info" size={18} />
            </button>
            {todayInfoOpen && (
              <span id="today-info-tip" role="tooltip"
                className="absolute right-0 top-full z-40 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-2xl bg-[var(--text)] px-3.5 py-2.5 text-left text-[13px] font-medium leading-snug text-[var(--bg)] shadow-[0_16px_36px_-12px_rgba(0,0,0,0.55)]">
                How many times you completed the path today
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Slide-in sidebar / drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)} className="fade-in absolute inset-0 h-full w-full bg-black/40 backdrop-blur-[2px]" />
          <nav aria-label="App menu" className="drawer-in absolute left-0 top-0 flex h-[100dvh] w-[86vw] max-w-[320px] flex-col overflow-y-auto overscroll-contain rounded-r-[28px] bg-[var(--surface)] shadow-2xl sm:max-w-[360px]">
            <div className="shrink-0 border-b border-[var(--border)] bg-[var(--tint)]/60 px-5 pb-4 pt-[max(1.25rem,env(safe-area-inset-top))]">
              <div className="flex items-center gap-3">
              <img src={hanumanImg} alt="Baby Hanuman Ji" className="h-14 w-14 shrink-0 rounded-2xl object-cover object-[72%_18%] shadow-[var(--card-shadow)]" />
              <div className="min-w-0 flex-1">
                <p lang="hi" className="font-devanagari text-lg font-bold leading-snug text-[var(--maroon)]">श्री हनुमान चालीसा</p>
                <p className="text-sm text-[var(--dim)]">Little Heart Studio</p>
              </div>
              <button type="button" aria-label="Close menu" onClick={() => setMenuOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] shadow-[var(--card-shadow)] transition-all duration-200 hover:rotate-90 hover:bg-[var(--tint)] active:scale-90"><Icon name="close" size={18} /></button>
              </div>
            </div>
            <div className="flex-1 shrink-0 space-y-5 p-4">
              {NAV_GROUPS.map((group, gi) => (
                <section key={group.heading} aria-label={group.heading}>
                  <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-[0.14em] text-[var(--accent)]">{group.heading}</h2>
                  <ul className="overflow-hidden rounded-[22px] border border-[var(--border)] bg-[var(--tint)]/70">
                    {group.items.map((item, ii) => {
                      const i = NAV_GROUPS.slice(0, gi).reduce((n, g) => n + g.items.length, 0) + ii;
                      const active = panel === item.view && item.label !== "Reminder" && !item.counter;
                      return (
                        <li key={item.label} className={ii > 0 ? "border-t border-[var(--border)]" : ""}>
                          <button type="button" onClick={() => {
                              openView(item.view);
                              if (item.counter) {
                                requestAnimationFrame(() => {
                                  document.getElementById("recitation-counter")?.scrollIntoView({ behavior: "smooth", block: "center" });
                                });
                              }
                            }}
                            aria-current={active ? "page" : undefined}
                            style={{ animationDelay: `${60 + i * 45}ms` }}
                            className={`nav-item-in group relative flex min-h-[64px] w-full items-center gap-3.5 px-3.5 py-3 text-left transition-all duration-200 hover:bg-[var(--surface)]/70 active:scale-[0.98] ${active ? "bg-[var(--surface)] shadow-[inset_3px_0_0_var(--accent)]" : ""}`}>
                            <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--accent)] shadow-[var(--card-shadow)] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110"><Icon name={item.icon} size={21} /></span>
                            <span className="min-w-0 flex-1">
                              <span className="block whitespace-nowrap text-[17px] font-semibold">{item.label}</span>
                              <span className="block truncate text-sm text-[var(--dim)]">{item.sub}</span>
                            </span>
                            <span aria-hidden="true" className="text-[var(--accent)] opacity-40 transition-all duration-200 group-hover:translate-x-1 group-hover:opacity-100"><Icon name="chevron" size={18} /></span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
            <div className="m-3 shrink-0 rounded-2xl bg-[var(--tint)] p-4 text-center">
              <p className="font-devanagari text-base text-[var(--maroon)]">जय श्री राम</p>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[var(--surface)]/80 px-1 py-2">
                  <p className="text-lg font-bold leading-none text-[var(--accent)]">{todayCount}</p>
                  <p className="mt-1 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">Today</p>
                </div>
                <div className="rounded-xl bg-[var(--surface)]/80 px-1 py-2">
                  <p className="text-lg font-bold leading-none text-[var(--accent)]">{streakDays}</p>
                  <p className="mt-1 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">Streak</p>
                </div>
                <div className="rounded-xl bg-[var(--surface)]/80 px-1 py-2">
                  <p className="text-lg font-bold leading-none text-[var(--accent)]">{totalCount}</p>
                  <p className="mt-1 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-[var(--dim)]">Total</p>
                </div>
              </div>
            </div>
          </nav>
        </div>
      )}

      <main className="mx-auto w-full max-w-[42rem] px-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-16 md:max-w-[52rem] lg:max-w-[64rem]">
        <h1 className="sr-only">Hanuman Chalisa Online — Daily Paath with Audio</h1>
        {panel !== null && (
          <div className="w-full">
          <button type="button" onClick={() => openView(null)}
            className="mt-3 flex min-h-12 items-center gap-2 rounded-full bg-[var(--surface)] shadow-[var(--card-shadow)] px-4 text-base font-semibold">
            ← Back to Path
          </button>
          </div>
        )}
        {panel === null && (<>
        {/* Full home banner — the photo is shown complete (object-contain)
            over a soft blurred fill of itself, so Hanuman ji is never
            cropped or stretched at any screen width. The title sits in a
            bar below the photo on mobile/tablet and on the left over the
            blurred area on desktop, never over the kid. */}
        <figure className="rise-in relative mt-2 overflow-hidden rounded-[28px] bg-[#fdeeda] shadow-[0_24px_48px_-20px_rgba(180,83,9,0.45)]">
          {BANNER_IMAGES.map((img, i) => (
            <img key={img.alt} src={img.src} alt="" aria-hidden="true"
              className={`absolute inset-0 h-full w-full scale-125 object-cover object-[70%_40%] blur-2xl saturate-150 transition-opacity duration-1000 ${i === bannerIndex ? "opacity-100" : "opacity-0"}`} />
          ))}
          <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(100deg,rgba(255,243,224,0.55),rgba(255,243,224,0.12)_55%,rgba(255,226,190,0.3))]" />
          <div className="relative h-56 w-full min-[400px]:h-64 sm:h-80 lg:h-[24rem]">
            {BANNER_IMAGES.map((img, i) => (
              <img key={img.alt} src={img.src} alt={i === bannerIndex ? img.alt : ""}
                aria-hidden={i !== bannerIndex}
                className={`absolute inset-0 h-full w-full object-contain object-center transition-opacity duration-1000 lg:object-right ${i === bannerIndex ? "opacity-100" : "opacity-0"}`} />
            ))}
            <span aria-hidden="true" className="absolute right-3 top-3 z-10 flex gap-1.5">
              {BANNER_IMAGES.map((img, i) => (
                <span key={img.alt} className={`h-1.5 rounded-full transition-all duration-500 ${i === bannerIndex ? "w-4 bg-white" : "w-1.5 bg-white/50"}`} />
              ))}
            </span>
          </div>
          <div aria-hidden="true" className="absolute inset-0 hidden bg-[linear-gradient(90deg,rgba(58,20,2,0.62)_0%,rgba(58,20,2,0.28)_38%,transparent_62%)] lg:block" />
          <figcaption className="relative flex flex-col items-center bg-[linear-gradient(180deg,rgba(74,28,4,0.92),rgba(58,20,2,0.96))] px-4 py-4 text-center sm:py-5 lg:absolute lg:inset-y-0 lg:left-0 lg:max-w-[36rem] lg:items-start lg:justify-center lg:bg-none lg:px-10 lg:py-0 lg:text-left">
            <span className="mb-3 hidden w-fit rounded-full bg-white/15 px-3 py-1 text-[13px] font-semibold tracking-wide text-[#ffe9c9] ring-1 ring-white/25 backdrop-blur-sm lg:inline-block">
              Little Heart Studio · Daily Path
            </span>
            <span lang="hi" className="font-devanagari flex items-center justify-center gap-2.5 whitespace-nowrap text-[clamp(1.5rem,6.2vw,2.5rem)] leading-tight text-[#fff7ea] [text-shadow:0_2px_12px_rgba(0,0,0,0.45)] lg:justify-start lg:gap-3 lg:text-[2.85rem]">
              <span aria-hidden="true" className="text-[0.72em] text-[#f5c26b]">॥</span>
              श्री हनुमान चालीसा
              <span aria-hidden="true" className="text-[0.72em] text-[#f5c26b]">॥</span>
            </span>
            <span aria-hidden="true" className="mt-3 flex w-56 max-w-full items-center gap-2.5 lg:w-64">
              <span className="h-px flex-1 bg-[linear-gradient(90deg,transparent,#f5c26b)] lg:bg-[linear-gradient(90deg,#f5c26b,rgba(245,194,107,0.25))]" />
              <span className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[#f5c26b]" />
              <span className="h-px flex-1 bg-[linear-gradient(90deg,#f5c26b,transparent)]" />
            </span>
            <span lang="hi" className="font-devanagari mt-2.5 whitespace-nowrap text-center text-[clamp(1.05rem,4.5vw,1.35rem)] font-semibold leading-snug text-[#ffe9c9] [text-shadow:0_2px_10px_rgba(0,0,0,0.45)] lg:text-left">
              जय श्री राम 🙏
            </span>
          </figcaption>
        </figure>

        {/* Quick feature cards — compact icon tiles in one row on mobile */}
        <nav aria-label="Quick features" className="mt-3 grid grid-cols-4 gap-2 sm:mt-4 sm:gap-3">
          {([
            { view: "pdf" as Panel, icon: "download" as IconName, label: "Download PDF", shortLabel: "PDF", sub: "Save the path on your phone" },
            { view: "video" as Panel, icon: "video" as IconName, label: "Watch Video", shortLabel: "Video", sub: "Whole Chalisa in one video" },
            { view: "jaap" as Panel, icon: "mala" as IconName, label: "Jaap Mala", shortLabel: "Jaap", sub: "108 Jaap Counter" },
            { view: "bookmarks" as Panel, icon: "bookmark" as IconName, label: "Bookmarks", shortLabel: "Saved", sub: bookmarks.length ? `${bookmarks.length} saved verse${bookmarks.length === 1 ? "" : "s"}` : "Your saved verses" },
          ]).map((card, i) => (
            <button
              key={card.label}
              type="button"
              onClick={() => openView(card.view)}
              aria-label={`${card.label} — ${card.sub}`}
              style={{ animationDelay: `${80 + i * 70}ms` }}
              className="rise-in group relative flex min-h-[5.25rem] flex-col items-center justify-center overflow-hidden rounded-[18px] bg-[var(--surface)] px-1.5 py-3 text-center shadow-[var(--card-shadow)] ring-1 ring-[var(--border)]/70 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_34px_-16px_rgba(180,83,9,0.5)] active:scale-[0.96] sm:min-h-0 sm:items-start sm:rounded-[20px] sm:p-4 sm:text-left lg:p-5"
            >
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-[linear-gradient(90deg,var(--accent),var(--accent-2))] opacity-80" />
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_8px_18px_-8px_var(--accent)] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-110 group-active:scale-95 sm:h-11 sm:w-11">
                <Icon name={card.icon} size={20} />
              </span>
              <span className="mt-2 flex items-center gap-1 whitespace-nowrap text-[12.5px] font-bold leading-tight sm:mt-3 sm:text-[16px] sm:leading-snug">
                <span className="sm:hidden">{card.shortLabel}</span>
                <span className="hidden sm:inline">{card.label}</span>
                <span aria-hidden="true" className="hidden text-[var(--accent)] opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:opacity-100 sm:inline-flex">
                  <Icon name="chevron" size={15} />
                </span>
              </span>
              <span className="mt-0.5 hidden text-sm leading-snug text-[var(--dim)] sm:block">{card.sub}</span>
            </button>
          ))}
        </nav>

        {/* Reminder + counter sit with the path below the banner, not beside it */}
        <div className="w-full">
        {/* Daily reminder banner */}
        {showReminder && (
          <div
            role="status"
            className="mt-4 flex items-center gap-3 rounded-[var(--radius)] bg-[var(--surface)] px-4 py-3 shadow-[var(--card-shadow)]"
          >
            <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--tint)] text-[var(--accent)]">
              <Icon name="bell" size={20} />
            </span>
            <p className="min-w-0 flex-1 text-sm">
              <strong>Time for today's path 🙏</strong>
              <span className="block text-[var(--dim)]">
                You set a reminder for {prefs.reminderTime}. No recitation
                counted yet today.
              </span>
            </p>
            <button
              type="button"
              aria-label="Dismiss reminder for today"
              onClick={() => {
                setReminderDismissed(true);
                try {
                  localStorage.setItem(REMINDER_DISMISSED_KEY, today);
                } catch {
                  // ignore
                }
              }}
              className="min-h-10 shrink-0 px-2 text-sm font-medium text-[var(--dim)] underline"
            >
              Later
            </button>
          </div>
        )}

        {/* Daily counter — clean and simple, details always open */}
        <section
          id="recitation-counter"
          aria-label="Daily recitation counter"
          style={{ animationDelay: "380ms" }}
          className="rise-in relative mt-3 scroll-mt-24 overflow-hidden rounded-[var(--radius)] bg-[var(--surface)] p-4 shadow-[var(--card-shadow)] sm:p-5"
        >
          {/* Header row: title on the left, today's count + complete
              button on the opposite (right) side. On mobile the button
              drops to its own full-width row under title + count. */}
          <div className="relative grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-3 sm:grid-cols-[1fr_auto_auto] sm:gap-x-4">
            <div className="flex min-w-0 items-center gap-3">
              <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_10px_22px_-10px_var(--accent)]">
                <Icon name="mala" size={22} />
              </span>
              <div className="min-w-0">
                <h2 className="whitespace-nowrap text-xl font-extrabold leading-tight tracking-tight text-[var(--maroon)]">
                  Your Counter
                </h2>
                <p className="hidden whitespace-nowrap text-[13px] leading-snug text-[var(--dim)] min-[420px]:block">
                  Count every completed path 🙏
                </p>
              </div>
            </div>

            {/* Today's count — opposite the title */}
            <div className="relative flex items-center gap-2 justify-self-end" role="img" aria-label={`${todayCount} recitations today, goal ${prefs.dailyGoal}`}>
              {stats.isPending ? (
                <span className="text-4xl font-extrabold leading-none text-[var(--accent)] sm:text-5xl">–</span>
              ) : (
                <AnimatedNumber value={todayCount} className="text-4xl font-extrabold leading-none text-[var(--accent-2)] sm:text-5xl" />
              )}
              {celebrate > 0 && (
                <span key={celebrate} aria-hidden="true" className="float-plus pointer-events-none absolute -top-4 left-0 z-10 rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] px-1.5 py-0.5 text-xs font-extrabold text-[var(--on-accent)] shadow-lg sm:-top-2 sm:left-6 sm:px-2 sm:text-sm">
                  +1
                </span>
              )}
              <span className="leading-tight">
                <span className="block whitespace-nowrap text-[13px] font-semibold text-[var(--dim)]">Recitations</span>
                <span className="block whitespace-nowrap text-[13px] font-semibold text-[var(--dim)]">Today</span>
              </span>
            </div>

            {/* Short, clear label. Desktop gets a hover/focus tooltip;
                mobile (no hover) gets the same hint as small text under
                the button so people know to tap it after the path. */}
            <div className="group/pathdone relative col-span-2 sm:col-span-1">
              <span
                role="tooltip"
                className="pointer-events-none absolute right-0 top-full z-20 mt-2 hidden -translate-y-1 whitespace-nowrap rounded-full bg-[#3b1d0e] px-3.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-[0_12px_28px_-10px_rgba(59,29,14,0.65)] transition-all duration-200 group-hover/pathdone:translate-y-0 group-hover/pathdone:opacity-100 group-focus-within/pathdone:translate-y-0 group-focus-within/pathdone:opacity-100 sm:block"
              >
                <span aria-hidden="true" className="absolute -top-1 right-[84px] h-2.5 w-2.5 rotate-45 bg-[#3b1d0e]" />
                <span className="relative">Tap after completing the path</span>
              </span>
              <button
                type="button"
                onClick={() => handleAdjust(1)}
                disabled={adjust.isPending || stats.isPending}
                aria-label="Recitation Done — tap after completing the path"
                aria-describedby="path-done-hint"
                className="complete-btn group relative min-h-12 w-full overflow-hidden rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] px-5 py-2.5 text-[15px] font-bold leading-snug text-[var(--on-accent)] shadow-[0_14px_28px_-12px_var(--accent)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_-12px_var(--accent)] active:translate-y-0 active:scale-[0.97] disabled:opacity-60 sm:w-auto sm:text-base"
              >
                <span key={celebrate} className="btn-label-pop relative z-10 inline-flex items-center justify-center gap-2 whitespace-nowrap">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/25 transition-transform duration-200 group-hover:scale-110">
                    <Icon name="check" size={17} strokeWidth={2.8} />
                  </span>
                  Recitation Done 🙏
                </span>
              </button>
              <p
                id="path-done-hint"
                className="mt-1.5 whitespace-nowrap text-center text-xs font-medium leading-snug text-[var(--dim)] sm:hidden"
              >
                Tap after completing the path
              </p>
            </div>
          </div>

            {/* Streak / Total / Goal — one slim row */}
            <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
              {([
                { icon: "flame" as IconName, label: "Day streak", short: "Streak", value: streakDays, bg: "bg-[linear-gradient(135deg,#f59e0b,#ea580c)]" },
                { icon: "book" as IconName, label: "Total paths", short: "Total", value: totalCount, bg: "bg-[linear-gradient(135deg,var(--accent),var(--maroon))]" },
                { icon: "target" as IconName, label: "Daily goal", short: "Goal", value: prefs.dailyGoal, bg: "bg-[linear-gradient(135deg,#d97706,var(--gold))]" },
              ]).map((tile) => (
                <div key={tile.label} title={tile.label} className="stat-tile flex items-center justify-center gap-1.5 rounded-xl bg-[var(--tint)] px-1.5 py-1.5 sm:gap-2 sm:px-2.5">
                  <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white ${tile.bg}`}>
                    <Icon name={tile.icon} size={16} />
                  </span>
                  <span className="min-w-0 leading-none">
                    <span className="block whitespace-nowrap text-base font-extrabold leading-none">
                      {stats.isPending && tile.label !== "Daily goal" ? "–" : <AnimatedNumber value={tile.value} />}
                    </span>
                    <span className="mt-0.5 block whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-[var(--dim)]">
                      {tile.short}
                    </span>
                  </span>
                </div>
              ))}
            </div>

          {/* Daily goal bubbles */}
          <div className="relative mt-3 rounded-3xl bg-[linear-gradient(135deg,var(--tint),transparent)] p-3 sm:p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h3 className="inline-flex items-center gap-2 whitespace-nowrap text-[15px] font-bold sm:text-base">
                <span aria-hidden="true" className="text-[var(--accent)]"><Icon name="sparkles" size={19} /></span>
                {todayCount >= prefs.dailyGoal
                  ? "Daily goal complete!"
                  : "Choose your daily goal"}
              </h3>
            </div>
            <div role="group" aria-label="Set daily goal" className="mt-2.5 flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {GOAL_OPTIONS.map((goal) => {
                const selected = prefs.dailyGoal === goal;
                const reached = todayCount >= goal;
                return (
                  <button
                    key={goal}
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Daily goal ${goal} recitations`}
                    onClick={() => setPrefs((p) => ({ ...p, dailyGoal: goal }))}
                    className={`goal-bubble relative flex h-12 w-12 flex-col items-center justify-center rounded-full text-base font-extrabold transition-all duration-200 sm:h-14 sm:w-14 sm:text-lg ${
                      selected
                        ? "scale-110 bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_14px_26px_-10px_var(--accent)] ring-4 ring-[var(--accent)]/25"
                        : "bg-[var(--surface)] text-[var(--dim)] shadow-[var(--card-shadow)] ring-1 ring-[var(--border)] hover:-translate-y-1 hover:text-[var(--accent-2)] hover:ring-[var(--accent)]/50 active:scale-95"
                    }`}
                  >
                    {goal}
                    <span className={`whitespace-nowrap text-[9.5px] font-bold uppercase tracking-wide ${selected ? "opacity-90" : "opacity-70"}`}>
                      {goal === 1 ? "path" : "paths"}
                    </span>
                    {reached && (
                      <span aria-hidden="true" className={`absolute -right-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full shadow ${selected ? "bg-white text-[var(--accent-2)]" : "bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)]"}`}>
                        <Icon name="check" size={11} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div aria-hidden="true" className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--border)]/80">
              <div
                className="goal-progress h-full rounded-full bg-[linear-gradient(90deg,#f59e0b,var(--accent),var(--accent-2))]"
                style={{ width: `${Math.min(100, (todayCount / prefs.dailyGoal) * 100)}%` }}
              />
            </div>
            {todayCount >= prefs.dailyGoal && (
              <p role="status" className="goal-celebrate mt-2 text-center text-sm font-bold text-[var(--accent-2)]">
                🎉 Jai Shree Ram 🙏
              </p>
            )}
          </div>

          {notice && (
            <p role="status" className="relative mt-2.5 text-center text-sm font-medium text-[var(--dim)]">
              {notice}
            </p>
          )}
          {stats.isError && (
            <p role="alert" className="relative mt-4 text-center text-sm text-[var(--maroon)]">
              Your counts could not be loaded.{" "}
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => stats.refetch()}
              >
                Try again
              </button>
            </p>
          )}

          {/* Counter details — always open, no accordion */}
          <div className="relative mt-3 border-t border-[var(--border)] pt-3">
            <div className="flex flex-nowrap items-center justify-between gap-2">
              <h3 className="whitespace-nowrap text-sm font-bold uppercase tracking-wide text-[var(--dim)]">Recent days</h3>
              <span className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleAdjust(-1)}
                  disabled={adjust.isPending || todayCount === 0 || stats.isPending}
                  className="min-h-9 whitespace-nowrap rounded-full bg-[var(--tint)] px-3.5 text-[13px] font-semibold text-[var(--text)] transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-40"
                >
                  Undo one
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  disabled={resetToday.isPending || todayCount === 0 || stats.isPending}
                  className="min-h-9 whitespace-nowrap rounded-full bg-[var(--tint)] px-3.5 text-[13px] font-semibold text-[var(--text)] transition-all hover:-translate-y-0.5 active:scale-95 disabled:opacity-40"
                >
                  Reset today
                </button>
              </span>
            </div>
            {confirmReset && (
              <div
                role="alertdialog"
                aria-label="Confirm reset of today's recitation count"
                className="fade-in mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius)] border border-[var(--accent)] bg-[var(--bg)] px-4 py-3"
              >
                <p className="min-w-0 flex-1 text-sm">
                  Reset today's count ({todayCount}) to 0? Past days stay as
                  they are.
                </p>
                <span className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={handleReset}
                    disabled={resetToday.isPending}
                    className="min-h-10 rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[var(--on-accent)] transition-all active:scale-95 disabled:opacity-60"
                  >
                    {resetToday.isPending ? "Resetting…" : "Yes, reset"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    disabled={resetToday.isPending}
                    className="min-h-10 rounded-full bg-[var(--surface)] shadow-[var(--card-shadow)] px-4 py-2 text-sm font-medium transition-all active:scale-95 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </span>
              </div>
            )}
            {historyRows.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
                {historyRows.map((row) => (
                  <li key={row.day} className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--tint)] px-2.5 py-1">
                    <span className="text-[var(--dim)]">{prettyDay(row.day, today)}</span>
                    <span className="font-bold text-[var(--accent-2)]">· {row.count}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-[var(--dim)]">
                No recitations counted yet.
              </p>
            )}
          </div>
</section>

        {/* Share the app — WhatsApp first, native share sheet if the
            phone offers one. Simple card under the counter. */}
        <section
          aria-label="Share Hanuman Chalisa"
          className="rise-in mt-3 rounded-[var(--radius)] bg-[var(--surface)] p-4 text-center shadow-[var(--card-shadow)] sm:p-5"
        >
          <h2 className="text-lg font-extrabold leading-snug tracking-tight text-[var(--maroon)] sm:text-xl">
            Share Hanuman Chalisa with family and friends 🙏
          </h2>
          <p className="mt-1 text-sm leading-snug text-[var(--dim)]">
            Free daily paath in Hindi, English &amp; Punjabi
          </p>
          <div className="mt-3 flex items-stretch justify-center gap-2">
            <button
              type="button"
              onClick={handleShareWhatsApp}
              aria-label="Share Hanuman Chalisa on WhatsApp"
              className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,#25d366,#128c7e)] px-5 py-2.5 text-[15px] font-bold leading-snug text-white shadow-[0_14px_28px_-12px_#128c7e] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.97] sm:max-w-xs sm:text-base"
            >
              <Icon name="share" size={19} />
              Share on WhatsApp
            </button>
            {canNativeShare && (
              <button
                type="button"
                onClick={handleShareNative}
                aria-label="More ways to share"
                title="More ways to share"
                className="inline-flex min-h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--tint)] text-[var(--accent-2)] shadow-[var(--card-shadow)] ring-1 ring-[var(--border)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
              >
                <Icon name="share" size={20} />
              </button>
            )}
          </div>
        </section>
        </div>
        </>)}

        {/* Feature pages — opened from the ☰ menu, one at a time */}
        {panel !== null && (
        <section
          id="features"
          aria-label="Features"
          className="mt-3 w-full rounded-[var(--radius)] bg-[var(--surface)] shadow-[var(--card-shadow)]"
        >
          <div>
            {panelButton(
              "pdf",
              "download",
              "Download PDF",
              "Save the full path as a PDF file on your phone",
            )}
            {panel === "pdf" && (
              <div className="space-y-4 px-4 pb-5 sm:px-6 sm:pb-6">
                <p className="text-base leading-relaxed text-[var(--dim)]">
                  Keep the whole path on your phone as a PDF file. Pick the
                  script and arth you want in the file — it starts from your
                  current reading settings.
                </p>
                <div className="rounded-3xl bg-[linear-gradient(135deg,var(--tint),transparent)] p-4">
                  <p className="text-[15px] font-semibold">Path script in the PDF</p>
                  <div role="group" aria-label="Path script in the PDF" className="mt-2.5 grid grid-cols-1 gap-2 min-[480px]:grid-cols-3">
                    {PDF_SCRIPT_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={pdfScript === option.value}
                        onClick={() => setPdfScript(option.value)}
                        className={`min-h-12 rounded-2xl px-2 py-2.5 text-sm font-semibold leading-snug transition-all active:scale-[0.98] ${
                          pdfScript === option.value
                            ? "bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_8px_18px_-8px_var(--accent)]"
                            : "bg-[var(--surface)] text-[var(--dim)] shadow-sm"
                        }`}
                      >
                        {option.value === "hi" ? "हिंदी" : option.value === "en" ? "English" : "Both"}
                        <span className={`block text-[11px] font-medium ${pdfScript === option.value ? "opacity-85" : "opacity-75"}`}>
                          {option.value === "hi" ? "Devanagari" : option.value === "en" ? "English letters" : "Hindi + English"}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rounded-3xl bg-[linear-gradient(135deg,var(--tint),transparent)] p-4">
                  <p className="text-[15px] font-semibold">Arth (meaning) in the PDF</p>
                  <div role="group" aria-label="Arth in the PDF" className="mt-2.5 space-y-2">
                    {PDF_ARTH_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={pdfArth === option.value}
                        onClick={() => setPdfArth(option.value)}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-medium transition-all active:scale-[0.99] ${
                          pdfArth === option.value
                            ? "bg-[var(--surface)] text-[var(--text)] shadow-[var(--card-shadow)] ring-2 ring-[var(--accent)]"
                            : "bg-[var(--surface)]/70 text-[var(--dim)]"
                        }`}
                      >
                        <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${pdfArth === option.value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--tint)] text-transparent"}`}>
                          <Icon name="check" size={14} />
                        </span>
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                {pdfError && (
                  <p role="alert" className="text-base text-[var(--maroon)]">
                    {pdfError}
                  </p>
                )}
                {pdfNotice && (
                  <p
                    role="status"
                    className="text-base font-medium text-[var(--maroon)]"
                  >
                    {pdfNotice}
                  </p>
                )}
                <button
                  type="button"
                  aria-label="Download the PDF file now"
                  onClick={() => handlePdf(false)}
                  disabled={pdfBusy}
                  className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] shadow-[0_8px_20px_-8px_var(--accent)] px-4 py-3.5 text-[17px] font-semibold text-[var(--on-accent)] disabled:opacity-60"
                >
                  <span className="inline-flex items-center gap-2"><Icon name="download" size={20} />{pdfBusy ? "Making your PDF…" : "Download PDF"}</span>
                </button>
                <button
                  type="button"
                  aria-label="Share the PDF file"
                  onClick={() => handlePdf(true)}
                  disabled={pdfBusy}
                  className="min-h-12 w-full rounded-[var(--radius)] border border-[var(--accent)] bg-[var(--bg)] px-4 py-3 text-base font-semibold text-[var(--accent)] disabled:opacity-60"
                >
<span className="inline-flex items-center gap-2"><Icon name="share" size={19} />Share PDF (WhatsApp, etc.)</span>
                </button>
                <p className="text-sm leading-relaxed text-[var(--dim)]">
                  The PDF is made on your phone — no internet needed. It
                  also looks good on A4 paper.
                </p>
              </div>
            )}
          </div>

          <div>
            {panelButton(
              "video",
              "video",
              "Full Chalisa Video",
              "Whole path in one video · Hariharan · T-Series",
            )}
            {panel === "video" && (
              <div className="px-4 pb-4 sm:px-6 sm:pb-6">
                <div className="relative aspect-video w-full overflow-hidden rounded-[var(--radius)] bg-black">
                  <iframe
                    src="https://www.youtube.com/embed/AETFvQonfV8"
                    title="Shree Hanuman Chalisa full video — Gulshan Kumar, Hariharan, T-Series Bhakti Sagar"
                    className="absolute inset-0 h-full w-full border-0"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
                <a
                  href="https://youtu.be/AETFvQonfV8"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block text-sm font-medium text-[var(--accent)] underline"
                >
                  Watch on YouTube ↗
                </a>
              </div>
            )}
          </div>

          <div>
            {panelButton(
              "options",
              "sliders",
              "Reading Options",
              `Arth: ${MEANING_OPTIONS.find((o) => o.value === prefs.meaningLang)?.label ?? ""} · reminder ${prefs.reminderOn ? prefs.reminderTime : "off"}`,
            )}
            {panel === "options" && (
              <div className="space-y-5 px-4 pb-5 sm:px-6 sm:pb-6">
                <div>
                  <p className="text-[15px] font-semibold">Arth (meaning) language</p>
                  <div role="group" aria-label="Arth language" className="mt-2.5 space-y-2">
                    {MEANING_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={prefs.meaningLang === option.value}
                        onClick={() => setPrefs((p) => ({ ...p, meaningLang: option.value }))}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-medium transition-all active:scale-[0.99] ${
                          prefs.meaningLang === option.value
                            ? "bg-[var(--tint)] text-[var(--text)] ring-2 ring-[var(--accent)]"
                            : "bg-[var(--bg)] text-[var(--dim)]"
                        }`}
                      >
                        <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${prefs.meaningLang === option.value ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--tint)] text-transparent"}`}>
                          <Icon name="check" size={14} />
                        </span>
                        {option.label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-[var(--dim)]">
                    {prefs.meaningLang === "off"
                      ? "Path only — no arth, so you can recite straight through."
                      : prefs.meaningLang === "hi-en"
                        ? "Mix — Hindi arth and English meaning, both shown under every verse."
                        : "Arth is shown under every verse."}
                  </p>
                </div>

                <div>
                  <p className="text-[15px] font-medium text-[var(--dim)]">
                    Path script — Hindi, English or both
                  </p>
                  <div
                    role="group"
                    aria-label="Path script"
                    className="mt-1.5 grid grid-cols-3 gap-1 rounded-full border border-[var(--border)] bg-[var(--bg)] p-1"
                  >
                    {SCRIPT_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={prefs.scriptMode === option.value}
                        onClick={() =>
                          setPrefs((p) => ({ ...p, scriptMode: option.value }))
                        }
                        className={`min-h-11 rounded-full px-2 py-2 text-sm font-semibold transition-colors ${
                          prefs.scriptMode === option.value
                            ? "bg-[var(--accent)] text-[var(--on-accent)]"
                            : "text-[var(--dim)]"
                        }`}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-base">Text size</span>
                  <span className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Smaller text"
                      disabled={prefs.fontStep === 0}
                      onClick={() =>
                        setPrefs((p) => ({
                          ...p,
                          fontStep: Math.max(0, p.fontStep - 1),
                        }))
                      }
                      className="min-h-11 min-w-11 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-sm font-semibold text-[var(--dim)] disabled:opacity-40"
                    >
                      A−
                    </button>
                    <button
                      type="button"
                      aria-label="Bigger text"
                      disabled={prefs.fontStep === FONT_SIZES.length - 1}
                      onClick={() =>
                        setPrefs((p) => ({
                          ...p,
                          fontStep: Math.min(FONT_SIZES.length - 1, p.fontStep + 1),
                        }))
                      }
                      className="min-h-11 min-w-11 rounded-full border border-[var(--border)] bg-[var(--bg)] px-3 text-base font-semibold text-[var(--dim)] disabled:opacity-40"
                    >
                      A+
                    </button>
                  </span>
                </div>

                <div>
                  <p className="text-[15px] font-semibold">Auto-scroll speed</p>
                  <div role="group" aria-label="Auto-scroll speed" className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-[var(--tint)] p-1">
                    {["Slow", "Medium", "Fast"].map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={prefs.scrollSpeed === i}
                        onClick={() => setPrefs((p) => ({ ...p, scrollSpeed: i }))}
                        className={`min-h-11 rounded-full px-2 py-2 text-sm font-semibold transition-colors ${
                          prefs.scrollSpeed === i
                            ? "bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_6px_14px_-6px_var(--accent)]"
                            : "text-[var(--dim)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[var(--border)] pt-4">
                  <p className="flex items-center gap-2 text-[15px] font-semibold">
                    <span className="text-[var(--accent)]"><Icon name="volume" size={18} /></span>
                    Listen voice
                  </p>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--dim)]">
                    The voice comes from your phone or browser. We pick the
                    clearest {prefs.scriptMode === "en" ? "Indian English" : "Hindi"} voice
                    on your device automatically.
                  </p>

                  <p className="mt-4 text-[15px] font-medium text-[var(--dim)]">Voice speed</p>
                  <div role="group" aria-label="Listen voice speed" className="mt-1.5 grid grid-cols-2 gap-1 rounded-full bg-[var(--tint)] p-1">
                    {["Slow", "Normal"].map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        aria-pressed={prefs.listenSpeed === i}
                        onClick={() => setPrefs((p) => ({ ...p, listenSpeed: i }))}
                        className={`min-h-11 rounded-full px-2 py-2 text-sm font-semibold transition-colors ${
                          prefs.listenSpeed === i
                            ? "bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_6px_14px_-6px_var(--accent)]"
                            : "text-[var(--dim)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <p className="mt-4 text-[15px] font-medium text-[var(--dim)]">Choose voice</p>
                  <div role="group" aria-label="Listen voice" className="mt-2 space-y-2">
                    <button
                      type="button"
                      aria-pressed={prefs.listenVoice === ""}
                      onClick={() => setPrefs((p) => ({ ...p, listenVoice: "" }))}
                      className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-medium transition-all active:scale-[0.99] ${
                        prefs.listenVoice === ""
                          ? "bg-[var(--tint)] text-[var(--text)] ring-2 ring-[var(--accent)]"
                          : "bg-[var(--bg)] text-[var(--dim)]"
                      }`}
                    >
                      <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${prefs.listenVoice === "" ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--tint)] text-transparent"}`}>
                        <Icon name="check" size={14} />
                      </span>
                      <span className="min-w-0 flex-1">
                        Auto — best voice
                        {activeVoice && prefs.listenVoice === "" && (
                          <span className="block text-[13px] font-normal text-[var(--dim)]">
                            Now using: {voiceLabel(activeVoice)}
                          </span>
                        )}
                      </span>
                    </button>
                    {listenVoices.map((voice) => (
                      <button
                        key={`${voice.name}-${voice.lang}`}
                        type="button"
                        aria-pressed={prefs.listenVoice === voice.name}
                        onClick={() => setPrefs((p) => ({ ...p, listenVoice: voice.name }))}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-left text-[15px] font-medium transition-all active:scale-[0.99] ${
                          prefs.listenVoice === voice.name
                            ? "bg-[var(--tint)] text-[var(--text)] ring-2 ring-[var(--accent)]"
                            : "bg-[var(--bg)] text-[var(--dim)]"
                        }`}
                      >
                        <span aria-hidden="true" className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${prefs.listenVoice === voice.name ? "bg-[var(--accent)] text-[var(--on-accent)]" : "bg-[var(--tint)] text-transparent"}`}>
                          <Icon name="check" size={14} />
                        </span>
                        <span className="min-w-0 flex-1 truncate">{voiceLabel(voice)}</span>
                        <span className="shrink-0 text-[12px] font-semibold uppercase tracking-wide opacity-70">{voice.lang}</span>
                      </button>
                    ))}
                    {listenVoices.length === 0 && (
                      <p className="rounded-2xl bg-[var(--bg)] px-4 py-3 text-sm leading-relaxed text-[var(--dim)]">
                        No {prefs.scriptMode === "en" ? "Indian English" : "Hindi"} voice was
                        found on this device, so Listen will use the device's
                        default voice. Installing a Hindi voice in your phone's
                        text-to-speech settings will make it much clearer.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-pressed={speaking}
                    onClick={testVoice}
                    className={`mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[15px] font-semibold transition-all active:scale-[0.99] ${
                      speaking
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--tint)] text-[var(--text)]"
                    }`}
                  >
                    {speaking ? (
                      <span aria-hidden="true" className="eq-bars"><span /><span /><span /></span>
                    ) : (
                      <Icon name="volume" size={18} />
                    )}
                    {speaking ? "Stop" : "Test this voice"}
                  </button>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--dim)]">
                    Tip: for an even better voice, install a Hindi voice in
                    your phone's text-to-speech settings — it will appear here
                    automatically.
                  </p>
                </div>

                <div id="reminder-section" className="scroll-mt-20 border-t border-[var(--border)] pt-4">
                  {switchRow("Daily reminder", prefs.reminderOn, () =>
                    setPrefs((p) => ({ ...p, reminderOn: !p.reminderOn })),
                  )}
                  {prefs.reminderOn && (
                    <div className="mt-3">
                      <label
                        htmlFor="reminder-time"
                        className="text-[15px] font-medium text-[var(--dim)]"
                      >
                        Remind me at
                      </label>
                      <input
                        id="reminder-time"
                        aria-label="Remind me at"
                        type="time"
                        value={prefs.reminderTime}
                        onChange={(e) =>
                          setPrefs((p) => ({
                            ...p,
                            reminderTime: e.target.value || "07:00",
                          }))
                        }
                        className="mt-1.5 min-h-12 w-full rounded-2xl border border-transparent bg-[var(--tint)] px-3 py-2.5 text-base text-[var(--text)]"
                      />
                      <p className="mt-1.5 text-sm text-[var(--dim)]">
                        After this time, the app shows a reminder here until
                        you count today's first recitation.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          <div>
            {panelButton(
              "jaap",
              "mala",
              "Jaap Mala Counter",
              activeJaap.count > 0 || activeJaap.rounds > 0
                ? `Today: ${activeJaap.count} / ${MALA}${activeJaap.rounds > 0 ? ` · ${activeJaap.rounds} ${activeJaap.rounds === 1 ? "mala" : "malas"} done` : ""}`
                : "Tap for each jaap · 108 = one mala",
            )}
            {panel === "jaap" && (
              <div className="px-4 pb-5 text-center sm:px-6 sm:pb-6">
                <div role="group" aria-label="Choose jaap" className="mx-auto flex w-fit max-w-full rounded-full bg-[var(--tint)] p-1">
                  {([
                    { mode: "hanuman" as const, label: "Hanuman Jaap" },
                    { mode: "siya" as const, label: "Siya Ram Jaap" },
                  ]).map((opt) => (
                    <button key={opt.mode} type="button" aria-pressed={jaapMode === opt.mode}
                      onClick={() => { setJaapMode(opt.mode); setJaapNotice(""); }}
                      className={`min-h-10 whitespace-nowrap rounded-full px-4 text-sm font-bold transition-all ${jaapMode === opt.mode ? "bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow" : "text-[var(--dim)]"}`}>
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-sm text-[var(--dim)]">
                  {jaapMode === "siya" ? "Say Siya Ram, tap the circle." : "Say the name, tap the circle."} One mala is {MALA} jaap.
                </p>
                <button
                  type="button"
                  onClick={tapJaap}
                  aria-label={`Jaap counter, ${activeJaap.count} of ${MALA}. Tap to count one jaap`}
                  className="mx-auto mt-4 flex h-40 w-40 flex-col items-center justify-center rounded-full border-4 border-[var(--accent)] bg-[var(--bg)] shadow-inner transition-transform active:scale-95 sm:h-48 sm:w-48"
                >
                  <span className="text-5xl font-semibold leading-none text-[var(--accent)]">
                    {activeJaap.count}
                  </span>
                  <span className="mt-1 text-sm text-[var(--dim)]">
                    of {MALA} · tap 🙏
                  </span>
                </button>
                <div
                  aria-hidden="true"
                  className="mx-auto mt-4 h-2 w-full max-w-xs overflow-hidden rounded-full bg-[var(--border)]"
                >
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-all"
                    style={{ width: `${(activeJaap.count / MALA) * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-[var(--dim)]">
                  {activeJaap.rounds > 0
                    ? `${activeJaap.rounds} ${activeJaap.rounds === 1 ? "mala" : "malas"} completed today`
                    : "No mala completed yet today"}
                </p>
                {jaapNotice && (
                  <p role="status" className="mt-1 text-sm font-medium text-[var(--maroon)]">
                    {jaapNotice}
                  </p>
                )}
                {(activeJaap.count > 0 || activeJaap.rounds > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveJaap({ day: today, count: 0, rounds: 0 });
                      setJaapNotice("");
                    }}
                    className="mt-2 min-h-10 text-sm font-medium text-[var(--dim)] underline"
                  >
                    Reset Jaap Counter
                  </button>
                )}
              </div>
            )}
          </div>

          <div>
            {panelButton(
              "bookmarks",
              "bookmark",
              "Bookmarks",
              bookmarks.length > 0
                ? `${bookmarks.length} ${bookmarks.length === 1 ? "verse" : "verses"} saved`
                : "Tap ☆ on any verse to save it here",
            )}
            {panel === "bookmarks" && (
              <div className="px-4 pb-4 sm:px-6 sm:pb-6">
                {bookmarks.length === 0 ? (
                  <p className="text-sm text-[var(--dim)]">
                    No bookmarks yet. Tap the ☆ beside any verse in the path
                    and it will be saved here for quick opening.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--border)]">
                    {bookmarks.map((index) => {
                      const entry = ALL_VERSES[index] ?? FALLBACK_ENTRY;
                      return (
                        <li key={index} className="flex items-center gap-2 py-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPanel(null); setMenuOpen(false);
                              if (focusMode) goToVerse(index);
                              else goToVerse(index, true);
                            }}
                            className="min-h-11 min-w-0 flex-1 text-left"
                          >
                            <span className="block text-sm font-semibold">
                              {verseTitle(entry.verse)}
                            </span>
                            <span
                              lang="hi"
                              className="font-devanagari block truncate text-sm text-[var(--dim)]"
                            >
                              {entry.verse.hindi[0]}
                            </span>
                          </button>
                          {bookmarkButton(index)}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
          <div>
            {panelButton(
              "feedback",
              "chat",
              "Feedback & Suggestions",
              feedback.data && feedback.data.items.length > 0
                ? `${feedback.data.items.length} ${feedback.data.items.length === 1 ? "suggestion" : "suggestions"} · tell us what else you want`
                : "Tell us what else you want in this app",
            )}
            {panel === "feedback" && (
              <div className="px-4 pb-5 sm:px-6 sm:pb-6">
                <p className="text-sm text-[var(--dim)]">
                  What else would you like in this app? Write your suggestion
                  — it is saved on this device and shown in the list below.
                </p>
                <form
                  className="mt-3 space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (feedbackMessage.trim().length < 3) {
                      setFeedbackError("Please write your suggestion first.");
                      setFeedbackNotice("");
                      return;
                    }
                    submitFeedback.mutate();
                  }}
                >
                  <div>
                    <label
                      htmlFor="feedback-name"
                      className="text-[15px] font-medium text-[var(--dim)]"
                    >
                      Your name (optional)
                    </label>
                    <input
                      maxLength={40}
                      id="feedback-name"
                      value={feedbackName}
                      onChange={(e) => setFeedbackName(e.target.value)}
                      placeholder="e.g. Simran"
                      className="mt-1.5 min-h-12 w-full rounded-2xl border border-transparent bg-[var(--tint)] px-3 py-2.5 text-base text-[var(--text)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="feedback-message"
                      className="text-[15px] font-medium text-[var(--dim)]"
                    >
                      Your suggestion
                    </label>
                    <textarea
                      maxLength={500}
                      id="feedback-message"
                      value={feedbackMessage}
                      onChange={(e) => {
                        setFeedbackMessage(e.target.value);
                        if (feedbackError) setFeedbackError("");
                      }}
                      rows={3}
                      placeholder="e.g. Please add Bajrang Baan also…"
                      className="mt-1.5 w-full rounded-2xl border border-transparent bg-[var(--tint)] px-3 py-2.5 text-base text-[var(--text)]"
                    />
                    <p className="mt-1 text-right text-xs text-[var(--dim)]">
                      {feedbackMessage.length} / 500
                    </p>
                  </div>
                  {feedbackError && (
                    <p role="alert" className="text-sm text-[var(--maroon)]">
                      {feedbackError}
                    </p>
                  )}
                  {feedbackNotice && (
                    <p role="status" className="text-sm font-medium text-[var(--maroon)]">
                      {feedbackNotice}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submitFeedback.isPending}
                    className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] shadow-[0_8px_20px_-8px_var(--accent)] px-4 py-3 text-base font-semibold text-[var(--on-accent)] disabled:opacity-60"
                  >
                    {submitFeedback.isPending
                      ? "Saving…"
                      : "Send suggestion 🙏"}
                  </button>
                </form>

                <h3 className="mt-5 text-sm font-semibold text-[var(--dim)]">
                  Your suggestions on this device
                </h3>
                {feedback.isPending ? (
                  <p className="mt-2 text-sm text-[var(--dim)]">Loading…</p>
                ) : feedback.isError ? (
                  <p role="alert" className="mt-2 text-sm text-[var(--maroon)]">
                    Suggestions could not be loaded.{" "}
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={() => feedback.refetch()}
                    >
                      Try again
                    </button>
                  </p>
                ) : feedback.data.items.length === 0 ? (
                  <p className="mt-2 text-sm text-[var(--dim)]">
                    No suggestions yet — yours can be the first.
                  </p>
                ) : (
                  <ul className="mt-2 divide-y divide-[var(--border)]">
                    {feedback.data.items.map((item) => (
                      <li key={item.id} className="py-3">
                        <p className="whitespace-pre-wrap text-base leading-relaxed">
                          {item.message}
                        </p>
                        <p className="mt-1 flex items-center justify-between gap-2 text-xs text-[var(--dim)]">
                          <span>
                            {item.name ?? "Anonymous"} ·{" "}
                            {new Date(item.createdAt).toLocaleDateString(
                              undefined,
                              { day: "numeric", month: "short", year: "numeric" },
                            )}
                          </span>
                          {feedback.data.isOwner && (
                            <button
                              type="button"
                              aria-label={`Remove suggestion by ${item.name ?? "Anonymous"}`}
                              disabled={deleteFeedback.isPending}
                              onClick={() => deleteFeedback.mutate(item.id)}
                              className="min-h-10 shrink-0 px-2 text-sm font-medium underline disabled:opacity-40"
                            >
                              Remove
                            </button>
                          )}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <div>
            {panelButton(
              "about",
              "info",
              "About",
              "Little Heart Studio",
            )}
            {panel === "about" && (
              <div className="px-4 pb-6 sm:px-6">
                <div className="mx-auto w-full max-w-xl text-center">
                  <img
                    src={hanumanImg}
                    alt="Baby Hanuman ji sitting in namaste with his gada and diya lamps"
                    className="h-44 w-full rounded-[24px] object-cover object-[72%_20%] shadow-[var(--card-shadow)] sm:h-56"
                  />
                  <h2 className="mt-5 text-3xl font-bold text-[var(--maroon)]">Jai Shree Ram 🙏</h2>
                  <p className="mt-1 text-xl font-bold text-[var(--accent)]">Little Heart Studio</p>
                  <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-[var(--text)]">
                    This free web app is made by Little Heart Studio so everyone
                    can read Hanuman Chalisa daily in Hindi, English and Punjabi.
                  </p>
                  <ul className="mt-5 space-y-3 rounded-3xl bg-[var(--tint)] p-5 text-left">
                    {["100% Free", "No login needed", "No download"].map((point) => (
                      <li key={point} className="flex items-center gap-3">
                        <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--on-accent)]">
                          <Icon name="check" size={17} strokeWidth={2.6} />
                        </span>
                        <span className="text-lg font-semibold">{point}</span>
                      </li>
                    ))}
                  </ul>
                  <a
                    href="https://instagram.com/kidos.studioo"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 block rounded-[22px] bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] px-4 py-3.5 text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent)] transition-transform active:scale-[0.98]"
                  >
                    <span className="block text-lg font-bold">Follow us on Instagram</span>
                    <span className="block opacity-90">@kidos.studioo</span>
                  </a>
                  <a
                    href="https://youtube.com/@kidosStudio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 block rounded-[22px] bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] px-4 py-3.5 text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent)] transition-transform active:scale-[0.98]"
                  >
                    <span className="block text-lg font-bold">Watch on YouTube</span>
                    <span className="block opacity-90">@kidosStudio</span>
                  </a>
                  <div className="mt-4 rounded-3xl bg-[var(--tint)] p-5">
                    <h3 className="text-lg font-bold">Rate this app</h3>
                    <div className="mt-2 flex items-center justify-center gap-1" role="group" aria-label="Rate this app">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          aria-label={`Rate ${star} ${star === 1 ? "star" : "stars"}`}
                          aria-pressed={appRating === star}
                          onClick={() => {
                            setAppRating(star);
                            setRatingThanks(true);
                            try { localStorage.setItem(RATING_KEY, String(star)); } catch { /* ignore */ }
                          }}
                          className={`flex h-12 w-12 items-center justify-center text-5xl leading-none transition-transform active:scale-90 ${
                            star <= appRating ? "text-[var(--gold)]" : "text-[var(--dim)] opacity-35"
                          }`}
                        >
                          <span aria-hidden="true">★</span>
                        </button>
                      ))}
                    </div>
                    {ratingThanks && (
                      <p role="status" className="mt-2 text-base font-medium text-[var(--maroon)]">
                        Thank you for your rating 🙏
                      </p>
                    )}
                  </div>
                  <p className="mt-5 text-base font-semibold text-[var(--maroon)]">Made with love ❤️</p>
                </div>
              </div>
            )}
          </div>
        </section>
        )}

        {panel === null && (<>
        {/* Path toolbar — sticky while reading */}
        <div className="sticky top-14 z-10 -mx-4 mt-4 bg-[var(--bg)]/95 px-4 pb-2 pt-2 backdrop-blur sm:-mx-6 sm:px-6 md:mx-0 md:top-16 md:w-full md:rounded-b-[24px] md:px-4">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={versePickerOpen}
            onClick={() => setVersePickerOpen(true)}
            className="flex min-h-12 w-full items-center gap-3 rounded-2xl bg-[var(--surface)] px-4 py-2.5 text-left shadow-[var(--card-shadow)] transition-transform active:scale-[0.99]"
          >
            <span className="flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full bg-[var(--maroon)] px-1 text-sm font-bold text-[#fff7ea]">
              {badgeText(currentEntry.verse)}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-base font-semibold text-[var(--text)]">
                {verseTitle(currentEntry.verse)}
              </span>
              <span className="block text-[13px] text-[var(--dim)]">
                Verse {current + 1} of {ALL_VERSES.length} · tap to jump to any verse
              </span>
            </span>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--tint)] text-[var(--accent)]">
              <Icon name="chevronDown" size={18} />
            </span>
          </button>
          {/* Row 1: language/script · Row 2: Arth mix + Path only together */}
          <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div
              role="group"
              aria-label="Path script: Hindi, English or both"
              className="grid w-full grid-cols-3 gap-1 rounded-full bg-[var(--surface)] shadow-[var(--card-shadow)] p-1 sm:w-auto sm:min-w-52 sm:flex-1"
            >
              {SCRIPT_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={prefs.scriptMode === option.value}
                  onClick={() =>
                    setPrefs((p) => ({ ...p, scriptMode: option.value }))
                  }
                  className={`min-h-11 whitespace-nowrap rounded-full px-0.5 py-1.5 text-sm font-semibold transition-all duration-150 active:scale-[0.97] ${
                    prefs.scriptMode === option.value
                      ? "bg-[var(--accent)] text-[var(--on-accent)]"
                      : "text-[var(--dim)]"
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:contents">
            <button
              type="button"
              aria-pressed={prefs.meaningLang === "hi-en"}
              aria-label="Hindi and English meaning mix: show both arth under every verse"
              onClick={() =>
                setPrefs((p) => ({
                  ...p,
                  meaningLang: p.meaningLang === "hi-en" ? "hi" : "hi-en",
                }))
              }
              className={`min-h-11 w-full rounded-full border px-2.5 py-2 text-[13px] font-semibold transition-all duration-150 active:scale-[0.97] sm:w-auto sm:min-w-[7rem] ${
                prefs.meaningLang === "hi-en"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              Arth Mix
            </button>
            <button
              type="button"
              aria-pressed={prefs.meaningLang === "off"}
              onClick={() => {
                if (prefs.meaningLang !== "off") {
                  lastArth.current = prefs.meaningLang;
                  setPrefs((p) => ({ ...p, meaningLang: "off" }));
                } else {
                  setPrefs((p) => ({ ...p, meaningLang: lastArth.current }));
                }
              }}
              className={`min-h-11 w-full rounded-full border px-2.5 py-2 text-[13px] font-semibold transition-all duration-150 active:scale-[0.97] sm:w-auto sm:min-w-[7rem] ${
                prefs.meaningLang === "off"
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              Path Only
            </button>
            </div>
          </div>
          <div
            aria-hidden="true"
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--border)]"
          >
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-sm text-[var(--dim)]">
              {verseTitle(currentEntry.verse)} · verse {current + 1} of{" "}
              {ALL_VERSES.length}
              {!focusMode && (
                <span className="hidden sm:inline"> · tap a verse to mark your place</span>
              )}
            </p>
            <span className="flex shrink-0 gap-1.5">
              <button
                type="button"
                aria-label="Reset recitation to the first verse"
                disabled={current === 0}
                onClick={() => {
                  setAutoScroll(false);
                  goToVerse(0, !focusMode);
                }}
                className="min-h-10 whitespace-nowrap rounded-full bg-[var(--surface)] shadow-[var(--card-shadow)] px-2.5 py-1 text-[13px] font-semibold text-[var(--text)] transition-transform duration-150 active:scale-[0.97] disabled:opacity-40 sm:px-3"
              >
<span className="inline-flex items-center gap-1.5"><Icon name="restart" size={15} />Start again</span>
              </button>
              {!focusMode && (
                <button
                  type="button"
                  aria-pressed={autoScroll}
                  onClick={() => setAutoScroll(!autoScroll)}
                  className={`min-h-10 whitespace-nowrap rounded-full border px-2.5 py-1 text-[13px] font-semibold transition-all duration-150 active:scale-[0.97] sm:px-3 ${
                    autoScroll
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)]"
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)]"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5"><Icon name={autoScroll ? "pause" : "play"} size={14} />{autoScroll ? "Stop scroll" : "Auto-scroll"}</span>
                </button>
              )}
            </span>
          </div>
          {/* Reading mode: Full Path | One by One */}
          <div
            role="group"
            aria-label="Reading mode"
            className="relative mt-2 grid grid-cols-2 rounded-full bg-[var(--tint)] p-1"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] shadow-[0_6px_16px_-6px_var(--accent)] transition-transform duration-300 ease-out"
              style={{ transform: focusMode ? "translateX(100%)" : "translateX(0)" }}
            />
            {([
              { focus: false, icon: "list" as IconName, label: "Full Path", sub: "Scroll all verses" },
              { focus: true, icon: "card" as IconName, label: "One by One", sub: "One verse at a time" },
            ]).map((mode) => (
              <button
                key={mode.label}
                type="button"
                aria-pressed={focusMode === mode.focus}
                onClick={() => {
                  if (focusMode === mode.focus) return;
                  setAutoScroll(false);
                  setPanel(null);
                  setFocusMode(mode.focus);
                  if (mode.focus) {
                    requestAnimationFrame(() => {
                      document
                        .getElementById("focus-card")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    });
                  }
                }}
                className={`relative z-10 flex min-h-12 items-center justify-center gap-1.5 rounded-full px-2 py-2 transition-colors sm:gap-2 sm:px-3 ${
                  focusMode === mode.focus ? "text-[var(--on-accent)]" : "text-[var(--dim)]"
                }`}
              >
                <Icon name={mode.icon} size={19} />
                <span className="text-left leading-tight">
                  <span className="block whitespace-nowrap text-sm font-bold sm:text-[15px]">{mode.label}</span>
                  <span className={`hidden text-[11px] font-medium min-[400px]:block ${focusMode === mode.focus ? "opacity-85" : "opacity-75"}`}>{mode.sub}</span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {focusMode ? (
          /* One-by-one recite mode */
          <section
            id="focus-card"
            aria-label="Recite one verse at a time"
            className="mt-2 w-full scroll-mt-[21rem] rounded-[var(--radius)] bg-[var(--surface)] shadow-[var(--card-shadow)] p-4 min-[480px]:scroll-mt-72 sm:p-6 lg:p-8"
            onTouchStart={(e) => {
              touchStartX.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              const start = touchStartX.current;
              const end = e.changedTouches[0]?.clientX;
              touchStartX.current = null;
              if (start == null || end == null) return;
              if (start - end > 48) goToVerse(current + 1);
              else if (end - start > 48) goToVerse(current - 1);
            }}
          >
            <div className="relative text-center">
              <p>
                <span lang="hi" className="font-devanagari text-lg text-[var(--maroon)]">
                  {currentEntry.section}
                </span>
                <span className="block text-sm font-medium text-[var(--dim)]">
                  {verseTitle(currentEntry.verse)}
                </span>
              </p>
              <span className="absolute right-0 top-0">{bookmarkButton(current)}</span>
            </div>
            <div key={current} className="verse-in py-6 text-center">{verseBody(currentEntry.verse, true, current)}</div>
            <div aria-hidden="true" className="mx-auto mb-1 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--border)]">
              <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--gold),var(--accent))] transition-all duration-300" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="pb-4 text-center text-[13px] font-medium text-[var(--dim)]">
              {current + 1} of {ALL_VERSES.length} · {Math.round(progressPct)}% of the path
            </p>

            <div className="pb-5 text-center">
              <button
                type="button"
                aria-pressed={speakingIndex === current}
                onClick={() => toggleListen(currentEntry.verse, current)}
                className={`min-h-11 rounded-full border px-5 py-2 text-sm font-semibold ${
                  speakingIndex === current
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent)]"
                    : "border-[var(--border)] bg-[var(--bg)] text-[var(--text)]"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  {speakingIndex === current ? (
                    <span aria-hidden="true" className="eq-bars"><span /><span /><span /></span>
                  ) : (
                    <Icon name="volume" size={18} />
                  )}
                  {speakingIndex === current ? "Stop listening" : "Listen to this verse"}
                </span>
              </button>
              {speakingIndex === current && activeVoice && (
                <p className="pt-2 text-[13px] font-medium text-[var(--dim)]">
                  Playing · {voiceLabel(activeVoice)} voice
                </p>
              )}
            </div>

            <div
              role="group"
              aria-label="Jump to a verse"
              className="flex flex-wrap justify-center gap-1.5 pb-5"
            >
              {ALL_VERSES.map((entry, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={`Go to ${verseTitle(entry.verse)}`}
                  aria-current={i === current ? "true" : undefined}
                  onClick={() => goToVerse(i)}
                  className="flex h-11 w-9 min-h-0 items-center justify-center sm:w-10"
                >
                  <span
                    aria-hidden="true"
                    className={`block h-4 w-4 rounded-full transition-all ${
                      i === current
                        ? "scale-125 bg-[var(--accent)] ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--surface)]"
                        : i < current
                          ? "bg-[var(--gold)]"
                          : "bg-[var(--border)]"
                    }`}
                  />
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => goToVerse(current - 1)}
                disabled={current === 0}
                className="flex min-h-14 flex-1 items-center justify-center gap-1.5 rounded-full border border-transparent bg-[var(--tint)] px-4 py-3 text-base font-semibold disabled:opacity-40"
              >
                <Icon name="chevronLeft" size={20} /> Previous
              </button>
              {current < ALL_VERSES.length - 1 ? (
                <button
                  type="button"
                  onClick={() => goToVerse(current + 1)}
                  className="flex min-h-14 flex-[1.4] items-center justify-center gap-1.5 rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] shadow-[0_10px_24px_-8px_var(--accent)] px-4 py-3 text-base font-bold text-[var(--on-accent)] transition-transform active:scale-[0.98]"
                >
                  Next <Icon name="chevronRight" size={20} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    handleAdjust(1);
                    goToVerse(0);
                  }}
                  disabled={adjust.isPending}
                  className="flex min-h-14 flex-[1.4] items-center justify-center gap-2 rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] shadow-[0_10px_24px_-8px_var(--accent)] px-4 py-3 text-base font-bold text-[var(--on-accent)] disabled:opacity-60"
                >
                  <Icon name="check" size={20} /> Complete path 🙏
                </button>
              )}
            </div>
            <p className="mt-3 text-center text-sm text-[var(--dim)]">
              Swipe left / right, or use the buttons, to move through the path.
            </p>
            {current === ALL_VERSES.length - 1 && (
              <p
                lang="hi"
                className="font-devanagari pt-3 text-center text-xl text-[var(--accent)]"
              >
                जय श्री राम 🙏 जय हनुमान
              </p>
            )}
          </section>
        ) : (
          /* Full path list */
          <section aria-label="Hanuman Chalisa text" className="w-full">
            {ALL_VERSES.map((entry, i) => {
              const showHeading =
                i === 0 || ALL_VERSES[i - 1]?.section !== entry.section;
              const isCurrent = i === current;
              return (
                <div key={i}>
                  {showHeading && (
                    <h2 className="flex items-center gap-3 pb-1 pt-7" aria-label={entry.section}>
                      <span aria-hidden="true" className="h-px flex-1 bg-[linear-gradient(90deg,transparent,var(--gold))]" />
                      <span lang="hi" className="font-devanagari rounded-full bg-[var(--tint)] px-4 py-1 text-lg font-semibold text-[var(--maroon)]">
                        {entry.section}
                      </span>
                      <span aria-hidden="true" className="h-px flex-1 bg-[linear-gradient(90deg,var(--gold),transparent)]" />
                    </h2>
                  )}
                  <article
                    id={`verse-${i}`}
                    onClick={() => setCurrent(i)}
                    className={`mb-2.5 cursor-pointer scroll-mt-[21rem] rounded-[var(--radius)] px-3.5 py-4 transition-all min-[480px]:scroll-mt-72 sm:px-5 sm:py-5 lg:px-6 ${
                      speakingIndex === i
                        ? "bg-[var(--surface)] shadow-[var(--card-shadow)] ring-2 ring-[var(--gold)]"
                        : isCurrent
                          ? "bg-[var(--surface)] shadow-[var(--card-shadow)] ring-2 ring-[var(--accent)]"
                          : "bg-[var(--surface)]/60 hover:bg-[var(--surface)]"
                    }`}
                  >
                    <div className="flex gap-2 sm:gap-3">
                      <button
                        type="button"
                        aria-label={`Mark ${verseTitle(entry.verse)} as current verse`}
                        aria-current={isCurrent ? "true" : undefined}
                        onClick={(e) => {
                          e.stopPropagation();
                          setCurrent(i);
                        }}
                        className={`mt-1 flex h-9 min-w-9 shrink-0 items-center justify-center rounded-full px-1 text-sm font-semibold ${
                          isCurrent
                            ? "bg-[var(--accent)] text-[var(--on-accent)]"
                            : "bg-[var(--maroon)] text-[#fff7ea]"
                        }`}
                      >
                        {badgeText(entry.verse)}
                      </button>
                      <div className="min-w-0 flex-1">{verseBody(entry.verse, false, i)}</div>
                      {listenButton(i)}
                      {bookmarkButton(i)}
                    </div>
                  </article>
                </div>
              );
            })}

            <p
              lang="hi"
              className="font-devanagari pt-6 text-center text-xl text-[var(--accent)]"
            >
              जय श्री राम 🙏 जय हनुमान
            </p>
            <div className="mx-auto max-w-md pt-5 text-center">
              <button
                type="button"
                onClick={openPdfPanel}
                className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] shadow-[0_8px_20px_-8px_var(--accent)] px-4 py-3 text-base font-semibold text-[var(--on-accent)]"
              >
<span className="inline-flex items-center gap-2"><Icon name="download" size={20} />Download this path as PDF</span>
              </button>
              <p className="pt-2 text-sm text-[var(--dim)]">
                Keep it on your phone and read anytime, even offline.
              </p>
            </div>
            <p className="mx-auto max-w-md pt-4 text-center text-[15px] leading-relaxed text-[var(--dim)]">
              Many devotees recite the Chalisa every day, especially on Tuesdays
              and Saturdays. Try “One by one” or auto-scroll above to recite
              hands-free, then tap the counter at the top for each completed
              recitation.
            </p>
          </section>
        )}
        </>)}
      </main>

      {versePickerOpen && (
        <div className="fixed inset-0 z-30" role="dialog" aria-modal="true" aria-label="Jump to a verse">
          <button
            type="button"
            aria-label="Close verse picker"
            onClick={() => setVersePickerOpen(false)}
            className="fade-in absolute inset-0 h-full w-full bg-black/45 backdrop-blur-[2px]"
          />
          <div className="sheet-in absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] bg-[var(--surface)] px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl sm:max-w-xl sm:rounded-[28px] sm:px-6 sm:pb-8">
            <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-[var(--border)]" />
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Jump to a verse</h2>
                <p className="text-sm text-[var(--dim)]">Doha, chaupai or the closing doha</p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setVersePickerOpen(false)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--tint)] text-[var(--text)]"
              >
                <Icon name="close" size={19} />
              </button>
            </div>
            {(["॥ दोहा ॥", "॥ चौपाई ॥"] as const).map((section, si) => (
              <div key={section} className="mt-5">
                <p lang="hi" className="font-devanagari text-base font-semibold text-[var(--maroon)]">
                  {si === 0 ? "॥ दोहा ॥ · Opening & closing" : "॥ चौपाई ॥ · 40 chaupais"}
                </p>
                <div className="mt-2.5 grid grid-cols-5 gap-2 sm:grid-cols-8">
                  {ALL_VERSES.map((entry, i) =>
                    entry.section === section ? (
                      <button
                        key={i}
                        type="button"
                        aria-label={`Go to ${verseTitle(entry.verse)}`}
                        aria-current={i === current ? "true" : undefined}
                        onClick={() => {
                          setVersePickerOpen(false);
                          goToVerse(i, !focusMode);
                        }}
                        className={`relative flex min-h-12 flex-col items-center justify-center rounded-2xl px-1 py-2 transition-transform active:scale-95 ${
                          i === current
                            ? "bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] text-[var(--on-accent)] shadow-[0_8px_18px_-8px_var(--accent)]"
                            : "bg-[var(--tint)] text-[var(--text)]"
                        }`}
                      >
                        <span className="text-[15px] font-bold leading-none">{badgeText(entry.verse)}</span>
                        <span className={`mt-1 text-[10px] font-medium leading-none ${i === current ? "opacity-85" : "text-[var(--dim)]"}`}>
                          {i + 1}/{ALL_VERSES.length}
                        </span>
                        {bookmarks.includes(i) && (
                          <span aria-hidden="true" className="absolute right-1 top-0.5 text-[10px] text-[var(--gold)]">★</span>
                        )}
                      </button>
                    ) : null,
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {panel === null && !menuOpen && (
        floatHidden ? (
          <button type="button" aria-label="Show recitation counter button"
            onClick={() => setFloatHidden(false)}
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface)]/85 text-[var(--accent)] opacity-75 shadow-[var(--card-shadow)] ring-1 ring-[var(--border)] backdrop-blur transition-all active:scale-95">
            <Icon name="check" size={17} strokeWidth={2.6} />
          </button>
        ) : (
          <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 flex items-center gap-0.5 rounded-full bg-[var(--surface)]/90 p-1 shadow-[0_14px_32px_-12px_rgba(180,83,9,0.55)] ring-1 ring-[var(--border)] backdrop-blur">
            <button type="button" onClick={() => handleAdjust(1)}
              disabled={adjust.isPending || stats.isPending}
              aria-label={`Recitation Done. Today ${todayCount}. Tap after completing the path`}
              className="flex min-h-10 items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,var(--accent),var(--accent-2))] px-3.5 text-sm font-extrabold text-[var(--on-accent)] transition-all active:scale-95 disabled:opacity-60">
              <Icon name="check" size={16} strokeWidth={3} />
              {todayCount}
            </button>
            <button type="button" aria-label="Hide counter button"
              onClick={() => setFloatHidden(true)}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--dim)] transition-colors hover:text-[var(--text)]">
              <Icon name="close" size={14} />
            </button>
          </div>
        )
      )}

      {petals > 0 && (
        <div
          key={petals}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
        >
          {Array.from({ length: 24 }, (_, i) => (
            <span
              key={i}
              className="petal"
              style={{
                left: `${(i * 41) % 100}%`,
                animationDelay: `${(i % 8) * 0.12}s`,
                fontSize: `${14 + (i % 4) * 5}px`,
              }}
            >
              {i % 3 === 0 ? "🌼" : i % 3 === 1 ? "🌸" : "🪔"}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
