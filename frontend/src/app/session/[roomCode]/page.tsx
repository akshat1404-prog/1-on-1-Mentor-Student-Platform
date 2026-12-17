"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import type { Client } from "@stomp/stompjs";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Power,
  Video,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  api,
  ApiError,
  getStoredToken,
  getStoredUser,
} from "@/lib/api";
import { ConnectionState, createStompClient } from "@/lib/stompClient";
import type { ChatMessage, Session, User } from "@/lib/types";
import { useWebRTC } from "@/hooks/useWebRTC";
import { CodeWorkspace } from "@/components/CodeWorkspace";
import { ChatPanel } from "@/components/ChatPanel";
import { VideoPanel } from "@/components/VideoPanel";

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${hrs}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export default function SessionWorkspacePage() {
  const params = useParams<{ roomCode: string }>();
  const router = useRouter();
  const roomCode = (params?.roomCode ?? "").toUpperCase();

  const clientId = useMemo(
    () =>
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2),
    []
  );

  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [initialCode, setInitialCode] = useState("");
  const [initialLang, setInitialLang] = useState("javascript");
  const [initialMessages, setInitialMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [wsState, setWsState] = useState<ConnectionState>("disconnected");
  const stompRef = useRef<Client | null>(null);

  const [activeTab, setActiveTab] = useState<"chat" | "video">("video");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [elapsedSecs, setElapsedSecs] = useState(0);
  const [copied, setCopied] = useState(false);
  const [ending, setEnding] = useState(false);

  const loadWorkspace = useCallback(
    async (code: string) => {
      try {
        let sessionData: Session;
        try {
          sessionData = await api.joinSession(code);
        } catch (err) {
          // If session already ended, allow participants to inspect history
          if (
            err instanceof ApiError &&
            err.status === 400 &&
            err.message.toLowerCase().includes("ended")
          ) {
            sessionData = await api.getSession(code);
          } else {
            throw err;
          }
        }

        const [messagesData, snapshotData] = await Promise.all([
          api.getMessages(code),
          api.getCodeSnapshot(code),
        ]);

        setSession(sessionData);
        setInitialMessages(messagesData);
        setInitialCode(snapshotData.content);
        setInitialLang(snapshotData.language);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
          return;
        }
        setError(
          err instanceof ApiError ? err.message : "Failed to load session"
        );
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    const token = getStoredToken();
    const storedUser = getStoredUser();
    if (!token || !storedUser) {
      router.replace("/login");
      return;
    }
    setUser(storedUser);
    if (roomCode) {
      void loadWorkspace(roomCode);
    }
  }, [roomCode, router, loadWorkspace]);

  // Connect STOMP WebSocket once session is loaded
  useEffect(() => {
    const token = getStoredToken();
    if (!token || !session) return;

    const client = createStompClient(token, setWsState);
    stompRef.current = client;
    client.activate();

    return () => {
      stompRef.current = null;
      void client.deactivate();
    };
  }, [session?.roomCode]);

  // Elapsed timer
  useEffect(() => {
    if (!session || session.status === "ENDED") return;
    const interval = setInterval(() => {
      setElapsedSecs((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [session]);

  const webrtc = useWebRTC({
    roomCode,
    clientId,
    userRole: user?.role ?? "STUDENT",
    stompClient: stompRef.current,
    isStompConnected: wsState === "connected",
  });

  const handleEndSession = async () => {
    if (!session) return;
    setEnding(true);
    try {
      const updated = await api.endSession(session.roomCode);
      setSession(updated);
      webrtc.endCall();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not end session"
      );
    } finally {
      setEnding(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-400">
        Joining session {roomCode}...
      </div>
    );
  }

  if (error || !session || !user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-950 px-4 text-center">
        <div className="max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 space-y-4">
          <h1 className="text-lg font-semibold text-white">
            Unable to open room
          </h1>
          <p className="text-sm text-rose-300">
            {error ?? "Session not found."}
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isMentor = user.id === session.mentor.id;
  const isEnded = session.status === "ENDED";
  const remainingSecs = Math.max(0, session.durationMins * 60 - elapsedSecs);

  return (
    <div className="flex h-screen flex-col bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-900/90 px-4 py-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Leave
          </Link>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-sm font-semibold text-white">
                {session.title}
              </h1>
              <span className="rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                {user.role}
              </span>
              {isEnded && (
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                  ENDED
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 truncate">
              Mentor: {session.mentor.name}
              {session.student
                ? ` · Student: ${session.student.name}`
                : " · Waiting for student"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Invite Link Copy */}
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-mono text-zinc-300 hover:bg-zinc-800"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-zinc-400" />
                {session.roomCode}
              </>
            )}
          </button>

          {/* Timer */}
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-mono text-zinc-300">
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
            <span>
              {formatDuration(elapsedSecs)} / {formatDuration(remainingSecs)} left
            </span>
          </div>

          {/* Connection Status */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
              wsState === "connected"
                ? "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                : wsState === "connecting"
                ? "bg-amber-500/10 text-amber-300 border border-amber-500/20"
                : "bg-rose-500/10 text-rose-300 border border-rose-500/20"
            }`}
          >
            {wsState === "connected" ? (
              <Wifi className="h-3 w-3" />
            ) : (
              <WifiOff className="h-3 w-3" />
            )}
            <span className="capitalize">{wsState}</span>
          </div>

          {isMentor && !isEnded && (
            <button
              type="button"
              disabled={ending}
              onClick={handleEndSession}
              className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              <Power className="h-3.5 w-3.5" />
              {ending ? "Ending..." : "End Session"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            title={sidebarOpen ? "Collapse side panel" : "Expand side panel"}
            className="rounded-md border border-zinc-700 bg-zinc-900 p-1.5 text-zinc-300 hover:bg-zinc-800"
          >
            {sidebarOpen ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Collaborative Code Editor */}
        <div className="flex-1 min-w-0">
          <CodeWorkspace
            roomCode={session.roomCode}
            clientId={clientId}
            initialCode={initialCode}
            initialLanguage={initialLang}
            stompClient={stompRef.current}
            isStompConnected={wsState === "connected"}
            readOnly={isEnded}
          />
        </div>

        {/* Collapsible Right Panel: Video & Chat */}
        {sidebarOpen && (
          <aside className="w-80 lg:w-96 shrink-0 border-l border-zinc-800 bg-zinc-900/40 flex flex-col">
            <div className="grid grid-cols-2 border-b border-zinc-800 bg-zinc-900/80">
              <button
                type="button"
                onClick={() => setActiveTab("video")}
                className={`flex items-center justify-center gap-2 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === "video"
                    ? "border-indigo-500 text-white"
                    : "border-transparent text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <Video className="h-3.5 w-3.5" />
                Video
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`flex items-center justify-center gap-2 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
                  activeTab === "chat"
                    ? "border-indigo-500 text-white"
                    : "border-transparent text-zinc-400 hover:text-zinc-200"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat
              </button>
            </div>

            <div className="flex-1 min-h-0 relative">
              {/* Keep VideoPanel mounted so WebRTC call stays alive while viewing Chat */}
              <div
                className={
                  activeTab === "video" ? "h-full" : "hidden"
                }
              >
                <VideoPanel
                  callStatus={webrtc.callStatus}
                  localStream={webrtc.localStream}
                  remoteStream={webrtc.remoteStream}
                  remoteName={webrtc.remoteName}
                  isMicMuted={webrtc.isMicMuted}
                  isCameraOff={webrtc.isCameraOff}
                  isScreenSharing={webrtc.isScreenSharing}
                  mediaError={webrtc.mediaError}
                  onStartCall={() => void webrtc.startCall()}
                  onEndCall={webrtc.endCall}
                  onToggleMic={webrtc.toggleMic}
                  onToggleCamera={webrtc.toggleCamera}
                  onToggleScreenShare={() => void webrtc.toggleScreenShare()}
                />
              </div>

              <div
                className={
                  activeTab === "chat" ? "h-full" : "hidden"
                }
              >
                <ChatPanel
                  roomCode={session.roomCode}
                  currentUserId={user.id}
                  initialMessages={initialMessages}
                  stompClient={stompRef.current}
                  isStompConnected={wsState === "connected"}
                  disabled={isEnded}
                />
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
