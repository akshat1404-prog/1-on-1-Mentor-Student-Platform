import type {
  AuthResponse,
  ChatMessage,
  CodeSnapshot,
  Role,
  Session,
  User,
} from "./types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

const TOKEN_KEY = "mentorflow_token";
const USER_KEY = "mentorflow_user";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function setAuthSession(auth: AuthResponse): void {
  localStorage.setItem(TOKEN_KEY, auth.token);
  localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export class ApiError extends Error {
  status: number;
  validationErrors?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    validationErrors?: Record<string, string>
  ) {
    super(message);
    this.status = status;
    this.validationErrors = validationErrors;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    let validationErrors: Record<string, string> | undefined;
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
      if (body?.validationErrors) validationErrors = body.validationErrors;
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(res.status, message, validationErrors);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export const api = {
  register(payload: {
    email: string;
    name: string;
    password: string;
    role: Role;
  }) {
    return request<AuthResponse>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  me() {
    return request<User>("/api/auth/me");
  },

  listSessions() {
    return request<Session[]>("/api/sessions");
  },

  createSession(payload: {
    title: string;
    scheduledAt?: string;
    durationMins?: number;
  }) {
    return request<Session>("/api/sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  getSession(roomCode: string) {
    return request<Session>(`/api/sessions/${encodeURIComponent(roomCode)}`);
  },

  joinSession(roomCode: string) {
    return request<Session>(
      `/api/sessions/${encodeURIComponent(roomCode)}/join`,
      { method: "POST" }
    );
  },

  endSession(roomCode: string) {
    return request<Session>(
      `/api/sessions/${encodeURIComponent(roomCode)}/end`,
      { method: "POST" }
    );
  },

  getMessages(roomCode: string) {
    return request<ChatMessage[]>(
      `/api/sessions/${encodeURIComponent(roomCode)}/messages`
    );
  },

  getCodeSnapshot(roomCode: string) {
    return request<CodeSnapshot>(
      `/api/sessions/${encodeURIComponent(roomCode)}/code`
    );
  },
};
