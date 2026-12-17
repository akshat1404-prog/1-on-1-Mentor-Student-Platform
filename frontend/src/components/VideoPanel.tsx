"use client";

import { useEffect, useRef } from "react";
import {
  AlertCircle,
  Mic,
  MicOff,
  MonitorUp,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import type { CallStatus } from "@/hooks/useWebRTC";

interface VideoPanelProps {
  callStatus: CallStatus;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  remoteName: string | null;
  isMicMuted: boolean;
  isCameraOff: boolean;
  isScreenSharing: boolean;
  mediaError: string | null;
  onStartCall: () => void;
  onEndCall: () => void;
  onToggleMic: () => void;
  onToggleCamera: () => void;
  onToggleScreenShare: () => void;
}

export function VideoPanel({
  callStatus,
  localStream,
  remoteStream,
  remoteName,
  isMicMuted,
  isCameraOff,
  isScreenSharing,
  mediaError,
  onStartCall,
  onEndCall,
  onToggleMic,
  onToggleCamera,
  onToggleScreenShare,
}: VideoPanelProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  const inCall =
    callStatus === "starting" ||
    callStatus === "waiting" ||
    callStatus === "connecting" ||
    callStatus === "connected";

  return (
    <div className="flex h-full flex-col justify-between bg-zinc-900/50 p-3 space-y-3">
      {mediaError && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <span>{mediaError}</span>
        </div>
      )}

      {/* Video Feeds */}
      <div className="flex-1 flex flex-col gap-3 min-h-0">
        {/* Remote Video */}
        <div className="relative flex-1 min-h-[160px] overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center">
          {remoteStream && remoteStream.getTracks().length > 0 ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="text-center px-4">
              <p className="text-sm font-medium text-zinc-300">
                {callStatus === "waiting"
                  ? "Waiting for the other participant to join..."
                  : callStatus === "connecting"
                  ? "Connecting peer-to-peer..."
                  : "Video call not started"}
              </p>
              <p className="mt-1 text-xs text-zinc-500">
                Peer-to-peer WebRTC audio &amp; video
              </p>
            </div>
          )}
          {remoteName && (
            <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-xs text-zinc-200">
              {remoteName}
            </span>
          )}
        </div>

        {/* Local Video */}
        <div className="relative h-36 shrink-0 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950 flex items-center justify-center">
          {localStream ? (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-xs text-zinc-500">Local camera preview</span>
          )}
          <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-xs text-zinc-200">
            You {isScreenSharing ? "(Screen)" : ""}
          </span>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-2 pt-1">
        {!inCall ? (
          <button
            type="button"
            onClick={onStartCall}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors"
          >
            <Phone className="h-4 w-4" />
            Join Video Call
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={onToggleMic}
              title={isMicMuted ? "Unmute mic" : "Mute mic"}
              className={`rounded-lg p-2.5 border transition-colors ${
                isMicMuted
                  ? "border-rose-500/40 bg-rose-500/20 text-rose-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
              }`}
            >
              {isMicMuted ? (
                <MicOff className="h-4 w-4" />
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleCamera}
              title={isCameraOff ? "Turn camera on" : "Turn camera off"}
              className={`rounded-lg p-2.5 border transition-colors ${
                isCameraOff
                  ? "border-rose-500/40 bg-rose-500/20 text-rose-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
              }`}
            >
              {isCameraOff ? (
                <VideoOff className="h-4 w-4" />
              ) : (
                <Video className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleScreenShare}
              title={isScreenSharing ? "Stop screen share" : "Share screen"}
              className={`rounded-lg p-2.5 border transition-colors ${
                isScreenSharing
                  ? "border-indigo-500/40 bg-indigo-500/20 text-indigo-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-200 hover:bg-zinc-700"
              }`}
            >
              <MonitorUp className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onEndCall}
              title="Leave call"
              className="rounded-lg bg-rose-600 p-2.5 text-white hover:bg-rose-500 transition-colors"
            >
              <PhoneOff className="h-4 w-4" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
