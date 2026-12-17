"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import type { Client } from "@stomp/stompjs";
import { Code2, Send } from "lucide-react";
import type { ChatMessage, MessageType } from "@/lib/types";
import { subscribeJson } from "@/lib/stompClient";

interface ChatPanelProps {
  roomCode: string;
  currentUserId: string;
  initialMessages: ChatMessage[];
  stompClient: Client | null;
  isStompConnected: boolean;
  disabled?: boolean;
}

export function ChatPanel({
  roomCode,
  currentUserId,
  initialMessages,
  stompClient,
  isStompConnected,
  disabled = false,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [isCodeMode, setIsCodeMode] = useState(false);
  const [codeLang, setCodeLang] = useState("javascript");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    if (!stompClient || !isStompConnected) return;
    const sub = subscribeJson<ChatMessage>(
      stompClient,
      `/topic/session/${roomCode}/chat`,
      (incoming) => {
        setMessages((prev) => {
          if (prev.some((m) => m.id === incoming.id)) return prev;
          return [...prev, incoming];
        });
      }
    );
    return () => {
      sub.unsubscribe();
    };
  }, [stompClient, isStompConnected, roomCode]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !stompClient || !stompClient.connected || disabled) return;

    const messageType: MessageType = isCodeMode ? "CODE" : "TEXT";
    stompClient.publish({
      destination: `/app/session/${roomCode}/chat`,
      body: JSON.stringify({
        content: trimmed,
        messageType,
        language: isCodeMode ? codeLang : null,
      }),
    });

    setDraft("");
    setIsCodeMode(false);
  };

  return (
    <div className="flex h-full flex-col bg-zinc-900/50">
      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <p className="text-center text-xs text-zinc-500 mt-8">
            No messages yet. Say hello or share a code snippet!
          </p>
        ) : (
          messages.map((msg) => {
            if (msg.messageType === "SYSTEM") {
              return (
                <div
                  key={msg.id}
                  className="flex justify-center"
                >
                  <span className="rounded-full bg-zinc-800/90 px-3 py-1 text-[11px] text-zinc-400">
                    {msg.content}
                  </span>
                </div>
              );
            }

            const isOwn = msg.senderId === currentUserId;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? "items-end" : "items-start"}`}
              >
                <div className="mb-1 flex items-center gap-2 text-[11px] text-zinc-400">
                  <span className="font-medium text-zinc-300">
                    {isOwn ? "You" : msg.senderName}
                  </span>
                  <span>
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {msg.messageType === "CODE" ? (
                  <div className="max-w-[90%] rounded-lg border border-zinc-700 bg-zinc-950 p-2.5 text-xs">
                    {msg.language && (
                      <div className="mb-1 text-[10px] uppercase tracking-wider text-indigo-400">
                        {msg.language}
                      </div>
                    )}
                    <pre className="overflow-x-auto font-mono text-zinc-200 whitespace-pre-wrap">
                      {msg.content}
                    </pre>
                  </div>
                ) : (
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 text-sm whitespace-pre-wrap ${
                      isOwn
                        ? "bg-indigo-600 text-white"
                        : "bg-zinc-800 text-zinc-100"
                    }`}
                  >
                    {msg.content}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-zinc-800 bg-zinc-900 p-2.5 space-y-2"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={disabled}
            onClick={() => setIsCodeMode((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors ${
              isCodeMode
                ? "bg-indigo-500/20 text-indigo-300 border border-indigo-500/30"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            {isCodeMode ? "Code Snippet" : "Send as Code"}
          </button>

          {isCodeMode && (
            <select
              value={codeLang}
              onChange={(e) => setCodeLang(e.target.value)}
              className="rounded border border-zinc-700 bg-zinc-950 px-2 py-0.5 text-xs text-zinc-200"
            >
              <option value="javascript">JavaScript</option>
              <option value="typescript">TypeScript</option>
              <option value="python">Python</option>
              <option value="java">Java</option>
            </select>
          )}
        </div>

        <div className="flex items-end gap-2">
          {isCodeMode ? (
            <textarea
              rows={3}
              value={draft}
              disabled={disabled}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Paste code snippet..."
              className="flex-1 resize-none rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
            />
          ) : (
            <input
              type="text"
              value={draft}
              disabled={disabled}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                disabled ? "Session has ended" : "Type a message..."
              }
              className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
            />
          )}
          <button
            type="submit"
            disabled={disabled || !isStompConnected || !draft.trim()}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
