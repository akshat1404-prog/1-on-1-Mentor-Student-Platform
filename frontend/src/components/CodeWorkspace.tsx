"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Editor, { OnMount } from "@monaco-editor/react";
import type { Client } from "@stomp/stompjs";
import type * as Monaco from "monaco-editor";
import { Play, Terminal, Trash2, Users } from "lucide-react";
import type { CodeSyncPayload, CursorPosition } from "@/lib/types";
import { subscribeJson } from "@/lib/stompClient";

const LANGUAGES = [
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
];

interface CodeWorkspaceProps {
  roomCode: string;
  clientId: string;
  initialCode: string;
  initialLanguage: string;
  stompClient: Client | null;
  isStompConnected: boolean;
  readOnly?: boolean;
}

export function CodeWorkspace({
  roomCode,
  clientId,
  initialCode,
  initialLanguage,
  stompClient,
  isStompConnected,
  readOnly = false,
}: CodeWorkspaceProps) {
  const [code, setCode] = useState(initialCode);
  const [language, setLanguage] = useState(initialLanguage || "javascript");
  const [remoteCursor, setRemoteCursor] = useState<{
    name: string;
    cursor: CursorPosition;
  } | null>(null);
  const [outputLines, setOutputLines] = useState<
    Array<{ kind: "log" | "error" | "info"; text: string }>
  >([]);
  const [showOutput, setShowOutput] = useState(true);

  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const isApplyingRemoteRef = useRef(false);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revisionRef = useRef(0);
  const languageRef = useRef(language);
  languageRef.current = language;

  useEffect(() => {
    setCode(initialCode);
  }, [initialCode]);

  useEffect(() => {
    if (initialLanguage) setLanguage(initialLanguage);
  }, [initialLanguage]);

  const publishCode = useCallback(
    (nextCode: string, nextLang: string, cursor: CursorPosition | null) => {
      if (!stompClient || !stompClient.connected) return;
      revisionRef.current += 1;
      const payload: CodeSyncPayload = {
        roomCode,
        clientId,
        language: nextLang,
        content: nextCode,
        cursor,
        revision: revisionRef.current,
      };
      stompClient.publish({
        destination: `/app/session/${roomCode}/code`,
        body: JSON.stringify(payload),
      });
    },
    [stompClient, roomCode, clientId]
  );

  // Subscribe to remote code updates
  useEffect(() => {
    if (!stompClient || !isStompConnected) return;
    const sub = subscribeJson<CodeSyncPayload>(
      stompClient,
      `/topic/session/${roomCode}/code`,
      (payload) => {
        if (payload.clientId === clientId) return;

        if (payload.language && payload.language !== languageRef.current) {
          setLanguage(payload.language);
        }

        if (payload.cursor && payload.senderName) {
          setRemoteCursor({
            name: payload.senderName,
            cursor: payload.cursor,
          });
        }

        const editor = editorRef.current;
        if (editor) {
          const model = editor.getModel();
          if (model && model.getValue() !== payload.content) {
            const savedPosition = editor.getPosition();
            isApplyingRemoteRef.current = true;
            model.pushEditOperations(
              [],
              [
                {
                  range: model.getFullModelRange(),
                  text: payload.content,
                },
              ],
              () => null
            );
            if (savedPosition) {
              editor.setPosition(savedPosition);
            }
            isApplyingRemoteRef.current = false;
          }
        }
        setCode(payload.content);
      }
    );

    return () => {
      sub.unsubscribe();
    };
  }, [stompClient, isStompConnected, roomCode, clientId]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor;
  };

  const handleEditorChange = (value: string | undefined) => {
    if (isApplyingRemoteRef.current) return;
    const nextCode = value ?? "";
    setCode(nextCode);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const pos = editorRef.current?.getPosition();
      const cursor: CursorPosition | null = pos
        ? { lineNumber: pos.lineNumber, column: pos.column }
        : null;
      publishCode(nextCode, languageRef.current, cursor);
    }, 150);
  };

  const handleLanguageChange = (nextLang: string) => {
    setLanguage(nextLang);
    const pos = editorRef.current?.getPosition();
    publishCode(
      code,
      nextLang,
      pos ? { lineNumber: pos.lineNumber, column: pos.column } : null
    );
  };

  const handleRunCode = () => {
    setShowOutput(true);
    if (language === "python" || language === "java") {
      setOutputLines([
        {
          kind: "info",
          text: `Browser runner supports JavaScript directly. For ${language.toUpperCase()}, use this editor to review syntax & pair-program, or run locally with ${
            language === "python" ? "python3" : "javac / java"
          }.`,
        },
      ]);
      return;
    }

    const logs: Array<{ kind: "log" | "error" | "info"; text: string }> = [];
    const formatArg = (arg: unknown) => {
      if (typeof arg === "string") return arg;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    };

    const customConsole = {
      log: (...args: unknown[]) =>
        logs.push({ kind: "log", text: args.map(formatArg).join(" ") }),
      warn: (...args: unknown[]) =>
        logs.push({
          kind: "info",
          text: "[warn] " + args.map(formatArg).join(" "),
        }),
      error: (...args: unknown[]) =>
        logs.push({
          kind: "error",
          text: "[error] " + args.map(formatArg).join(" "),
        }),
    };

    try {
      const runner = new Function("console", code);
      const result = runner(customConsole);
      if (result !== undefined) {
        logs.push({ kind: "info", text: `=> ${formatArg(result)}` });
      }
      if (logs.length === 0) {
        logs.push({ kind: "info", text: "Executed with no output." });
      }
    } catch (err) {
      logs.push({
        kind: "error",
        text: err instanceof Error ? err.message : String(err),
      });
    }
    setOutputLines(logs);
  };

  return (
    <div className="flex h-full flex-col bg-zinc-950">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/70 px-3 py-2">
        <div className="flex items-center gap-3">
          <select
            value={language}
            disabled={readOnly}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-200 focus:border-indigo-500 focus:outline-none disabled:opacity-60"
          >
            {LANGUAGES.map((lang) => (
              <option key={lang.value} value={lang.value}>
                {lang.label}
              </option>
            ))}
          </select>

          {remoteCursor && (
            <div className="flex items-center gap-1.5 rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-xs text-indigo-300 border border-indigo-500/20">
              <Users className="h-3 w-3" />
              <span>
                {remoteCursor.name} · Ln {remoteCursor.cursor.lineNumber}, Col{" "}
                {remoteCursor.cursor.column}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowOutput((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            <Terminal className="h-3.5 w-3.5" />
            {showOutput ? "Hide Output" : "Show Output"}
          </button>
          <button
            type="button"
            onClick={handleRunCode}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            Run
          </button>
        </div>
      </div>

      {/* Monaco Editor */}
      <div className="relative flex-1 min-h-0">
        <Editor
          height="100%"
          language={language}
          value={code}
          theme="vs-dark"
          onMount={handleEditorMount}
          onChange={handleEditorChange}
          options={{
            readOnly,
            minimap: { enabled: false },
            fontSize: 14,
            lineNumbers: "on",
            tabSize: 2,
            automaticLayout: true,
            scrollBeyondLastLine: false,
            wordWrap: "on",
            padding: { top: 12 },
          }}
        />
      </div>

      {/* Output Console */}
      {showOutput && (
        <div className="h-40 shrink-0 border-t border-zinc-800 bg-zinc-900/90 flex flex-col">
          <div className="flex items-center justify-between border-b border-zinc-800/80 px-3 py-1.5">
            <span className="text-xs font-medium uppercase tracking-wider text-zinc-400">
              Output Console
            </span>
            <button
              type="button"
              onClick={() => setOutputLines([])}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-1">
            {outputLines.length === 0 ? (
              <p className="text-zinc-500">
                Click &ldquo;Run&rdquo; to execute JavaScript or inspect output.
              </p>
            ) : (
              outputLines.map((line, idx) => (
                <div
                  key={idx}
                  className={
                    line.kind === "error"
                      ? "text-rose-400 whitespace-pre-wrap"
                      : line.kind === "info"
                      ? "text-amber-300/90 whitespace-pre-wrap"
                      : "text-zinc-200 whitespace-pre-wrap"
                  }
                >
                  {line.text}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
