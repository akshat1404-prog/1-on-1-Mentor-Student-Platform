"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  LogOut,
  Plus,
  Users,
} from "lucide-react";
import {
  api,
  ApiError,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
} from "@/lib/api";
import type { Session, User } from "@/lib/types";

function extractRoomCode(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/session\/([A-Za-z0-9]+)/i);
  if (match?.[1]) return match[1].toUpperCase();
  return trimmed.toUpperCase();
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Mentor create modal
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [durationMins, setDurationMins] = useState(60);
  const [creating, setCreating] = useState(false);

  // Student join input
  const [joinInput, setJoinInput] = useState("");
  const [joining, setJoining] = useState(false);

  // Copy feedback
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const loadSessions = useCallback(async () => {
    try {
      const list = await api.listSessions();
      setSessions(list);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearAuthSession();
        router.replace("/login");
        return;
      }
      setError(
        err instanceof ApiError ? err.message : "Failed to load sessions"
      );
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const token = getStoredToken();
    const storedUser = getStoredUser();
    if (!token || !storedUser) {
      router.replace("/login");
      return;
    }
    setUser(storedUser);
    void loadSessions();
  }, [router, loadSessions]);

  const handleCreateSession = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const created = await api.createSession({ title, durationMins });
      setSessions((prev) => [created, ...prev]);
      setTitle("");
      setDurationMins(60);
      setShowCreate(false);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Failed to create session"
      );
    } finally {
      setCreating(false);
    }
  };

  const handleJoinByCode = async (e: FormEvent) => {
    e.preventDefault();
    const code = extractRoomCode(joinInput);
    if (!code) return;
    setError(null);
    setJoining(true);
    try {
      await api.joinSession(code);
      router.push(`/session/${code}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not join session"
      );
      setJoining(false);
    }
  };

  const handleCopyInvite = async (roomCode: string) => {
    const url = `${window.location.origin}/session/${roomCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedCode(roomCode);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleLogout = () => {
    clearAuthSession();
    router.push("/login");
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-400">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-semibold text-lg text-white">
              1on1 Mentor Student Platform
            </Link>
            <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
              {user.role}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-zinc-300 hidden sm:inline">
              {user.name}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        {error && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
            {error}
          </div>
        )}

        {/* Action Bar */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Your Sessions</h1>
            <p className="text-sm text-zinc-400">
              {user.role === "MENTOR"
                ? "Create a 1-on-1 room and share the invite link with your student."
                : "Join a session using the room code or invite link from your mentor."}
            </p>
          </div>

          {user.role === "MENTOR" ? (
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Create Session
            </button>
          ) : (
            <form onSubmit={handleJoinByCode} className="flex gap-2">
              <input
                type="text"
                required
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value)}
                placeholder="Enter room code or link..."
                className="w-56 sm:w-64 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                type="submit"
                disabled={joining}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {joining ? "Joining..." : "Join"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>

        {/* Create Session Modal */}
        {showCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
            <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
              <h2 className="text-lg font-semibold text-white">
                New 1-on-1 Session
              </h2>
              <form onSubmit={handleCreateSession} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Session Title
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., React Hooks & State Review"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Duration (minutes)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={240}
                    value={durationMins}
                    onChange={(e) => setDurationMins(Number(e.target.value))}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                  >
                    {creating ? "Creating..." : "Create Room"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Sessions List */}
        {loading ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-10 text-center text-sm text-zinc-400">
            Loading sessions...
          </div>
        ) : sessions.length === 0 ? (
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-10 text-center">
            <p className="text-sm text-zinc-400">
              {user.role === "MENTOR"
                ? "No sessions yet. Click “Create Session” to start your first room."
                : "No sessions yet. Enter a room code from your mentor above to join."}
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {sessions.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/60 p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white">{s.title}</h3>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        s.status === "ACTIVE"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : s.status === "ENDED"
                          ? "bg-zinc-800 text-zinc-400"
                          : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      }`}
                    >
                      {s.status}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      {s.durationMins} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />
                      {s.mentor.name}
                      {s.student ? ` & ${s.student.name}` : " (Waiting for student)"}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-zinc-800/80 pt-3">
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(s.roomCode)}
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-300 hover:text-white"
                  >
                    {copiedCode === s.roomCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied link!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-zinc-400" />
                        Code: {s.roomCode}
                      </>
                    )}
                  </button>

                  <Link
                    href={`/session/${s.roomCode}`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 transition-colors"
                  >
                    {s.status === "ENDED" ? "View History" : "Enter Room"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
