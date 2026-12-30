export type Item = {
  id: string;
  module: string;
  ownerId: string;
  shared: boolean;
  title: string;
  description: string;
  status: string;
  priority: string;
  date: string | null;
  endDate: string | null;
  categoryId: string | null;
  favorite: boolean;
  position: number;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  data: Record<string, string | number | string[]>;
  checklist: { id?: string; title: string; done: boolean }[];
  category: Category | null;
  owner: { id: string; name: string };
  incoming: { sourceId: string; targetId: string; kind: string }[];
  outgoing: { sourceId: string; targetId: string; kind: string }[];
};
export type Category = {
  id: string;
  name: string;
  color: string;
  icon: string;
  shared: boolean;
  archived: boolean;
  position: number;
  ownerId: string;
  linkedModule: string | null;
};
export type Preferences = {
  theme: "light" | "dark" | "system";
  currency: string;
  accent: string;
  language: string;
  notifications: boolean;
  quietStart: string;
  quietEnd: string;
  widgets: string[];
  readNotifications?: string[];
};
export type User = {
  id: string;
  sessionId: string;
  username: string;
  name: string;
  email: string | null;
  avatar: string | null;
  bio: string;
  timezone: string;
  settings: Partial<Preferences>;
};
export type Bootstrap = {
  user: User;
  records: Item[];
  categories: Category[];
  users: { id: string; name: string }[];
  transactions: {
    id: string;
    sourceId: string;
    amount: string;
    currency: string;
    type: string;
    date: string;
    source: { title: string; module: string; data: Record<string, string> };
  }[];
  sessions: { id: string; createdAt: string; expiresAt: string }[];
  activity: {
    id: string;
    action: string;
    recordId: string | null;
    createdAt: string;
  }[];
};
export const defaultPreferences: Preferences = {
  theme: "light",
  currency: "CLP",
  accent: "#62B99A",
  language: "es-CL",
  notifications: true,
  quietStart: "23:00",
  quietEnd: "08:00",
  widgets: ["tasks", "agenda", "habits", "projects", "rewards", "notes"],
};
