import Link from "next/link";
import { ArrowRight, Code2, MessageSquare, Video } from "lucide-react";

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-zinc-950/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white font-bold">
              1
            </span>
            <span>1on1 Mentor Student Platform</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Get started
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col justify-center px-6 py-20">
        <div className="mx-auto max-w-4xl text-center">
          <span className="inline-block rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-300">
            1-on-1 Live Mentoring Workspace
          </span>
          <h1 className="mt-6 text-4xl font-bold tracking-tight sm:text-5xl text-white">
            Pair program, call, and chat in one focused room.
          </h1>
          <p className="mt-4 text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto">
            Create a private 1-on-1 room, share the invite code with your student,
            and collaborate in real time with a shared Monaco editor, WebRTC video,
            and persistent session chat.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-6 py-3 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
            >
              Create free account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-900 px-6 py-3 text-sm font-semibold text-zinc-200 hover:bg-zinc-800 transition-colors"
            >
              Sign in to Dashboard
            </Link>
          </div>
        </div>

        <div className="mx-auto mt-20 grid max-w-5xl gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <Code2 className="h-6 w-6 text-indigo-400" />
            <h2 className="mt-4 font-semibold text-white">Real-Time Code Editor</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Collaborative Monaco editor with syntax highlighting, remote cursor
              indicators, and instant JavaScript execution.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <Video className="h-6 w-6 text-emerald-400" />
            <h2 className="mt-4 font-semibold text-white">1-on-1 WebRTC Video</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Peer-to-peer audio, video, and screen sharing with mic/camera controls
              and graceful permission handling.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
            <MessageSquare className="h-6 w-6 text-amber-400" />
            <h2 className="mt-4 font-semibold text-white">Session-Bound Chat</h2>
            <p className="mt-2 text-sm text-zinc-400">
              Persistent message history, formatted code snippet sharing, and
              automatic join/end system notices.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
