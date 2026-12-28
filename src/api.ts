// Standalone data layer for the public web version.
//
// There is no server: every visitor's recitation counter and feedback
// suggestions are kept on their own device in localStorage, so each
// person counts separately and nothing is sent anywhere.

export interface Stats {
  todayCount: number;
  totalCount: number;
  streakDays: number;
  isOwner: boolean;
  counterMode: "device";
  history: { day: string; count: number }[];
}

export interface FeedbackItem {
  id: number;
  name: string | null;
  message: string;
  createdAt: string;
}

const FEEDBACK_KEY = "hanuman-chalisa-feedback";

function loadFeedback(): FeedbackItem[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item): item is FeedbackItem =>
            !!item &&
            typeof item === "object" &&
            typeof (item as FeedbackItem).id === "number" &&
            typeof (item as FeedbackItem).message === "string" &&
            typeof (item as FeedbackItem).createdAt === "string",
        );
      }
    }
  } catch {
    // fall through to empty list
  }
  return [];
}

function saveFeedback(items: FeedbackItem[]) {
  try {
    localStorage.setItem(FEEDBACK_KEY, JSON.stringify(items));
  } catch {
    // storage unavailable; suggestions just won't persist
  }
}

const emptyStats = (): Stats => ({
  todayCount: 0,
  totalCount: 0,
  streakDays: 0,
  isOwner: false,
  counterMode: "device",
  history: [],
});

export const api = {
  // counterMode "device" tells the app to count on this device.
  async getStats(_args: { today: string }): Promise<Stats> {
    return emptyStats();
  },

  async adjustCount(_args: { today: string; delta: 1 | -1 }): Promise<Stats> {
    return emptyStats();
  },

  async resetToday(_args: { today: string }): Promise<Stats> {
    return emptyStats();
  },

  async listFeedback(
    _args: Record<string, never>,
  ): Promise<{ isOwner: boolean; items: FeedbackItem[] }> {
    return { isOwner: true, items: loadFeedback() };
  },

  async submitFeedback(args: {
    name?: string;
    message: string;
  }): Promise<{ ok: boolean }> {
    const message = args.message.trim();
    if (message.length < 3) {
      throw new Error("Please write a little more.");
    }
    if (message.length > 500) {
      throw new Error("Please keep it under 500 characters.");
    }
    const items = loadFeedback();
    items.unshift({
      id: Date.now(),
      name: args.name?.trim() ? args.name.trim().slice(0, 40) : null,
      message,
      createdAt: new Date().toISOString(),
    });
    saveFeedback(items.slice(0, 50));
    return { ok: true };
  },

  async deleteFeedback(args: { id: number }): Promise<{ ok: boolean }> {
    saveFeedback(loadFeedback().filter((item) => item.id !== args.id));
    return { ok: true };
  },
};
