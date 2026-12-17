"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Client } from "@stomp/stompjs";
import type { Role, SignalPayload } from "@/lib/types";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

export type CallStatus =
  | "idle"
  | "starting"
  | "waiting"
  | "connecting"
  | "connected"
  | "ended";

interface UseWebRTCParams {
  roomCode: string;
  clientId: string;
  userRole: Role;
  stompClient: Client | null;
  isStompConnected: boolean;
}

export function useWebRTC({
  roomCode,
  clientId,
  userRole,
  stompClient,
  isStompConnected,
}: UseWebRTCParams) {
  const [callStatus, setCallStatus] = useState<CallStatus>("idle");
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [remoteName, setRemoteName] = useState<string | null>(null);

  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const makingOfferRef = useRef(false);
  const ignoreOfferRef = useRef(false);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const inCallRef = useRef(false);

  // Polite peer pattern prevents WebRTC offer glare between Mentor & Student
  const isPolite = userRole === "STUDENT";

  const sendSignal = useCallback(
    (type: SignalPayload["type"], data?: Record<string, unknown>) => {
      if (!stompClient || !stompClient.connected) return;
      const payload: SignalPayload = {
        type,
        clientId,
        data,
      };
      stompClient.publish({
        destination: `/app/session/${roomCode}/signal`,
        body: JSON.stringify(payload),
      });
    },
    [stompClient, roomCode, clientId]
  );

  const cleanupMediaAndPeer = useCallback(
    (notifyPeer = false) => {
      if (notifyPeer && inCallRef.current) {
        sendSignal("hangup");
      }
      inCallRef.current = false;

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (pcRef.current) {
        pcRef.current.ontrack = null;
        pcRef.current.onicecandidate = null;
        pcRef.current.onnegotiationneeded = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.close();
        pcRef.current = null;
      }

      pendingCandidatesRef.current = [];
      makingOfferRef.current = false;
      ignoreOfferRef.current = false;
      setLocalStream(null);
      setRemoteStream(null);
      setRemoteName(null);
      setIsScreenSharing(false);
      setIsMicMuted(false);
      setIsCameraOff(false);
    },
    [sendSignal]
  );

  const createPeerConnection = useCallback(() => {
    if (pcRef.current) return pcRef.current;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    const inboundStream = new MediaStream();
    setRemoteStream(inboundStream);

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        if (!inboundStream.getTracks().some((t) => t.id === track.id)) {
          inboundStream.addTrack(track);
        }
      });
      if (event.streams.length === 0 && event.track) {
        inboundStream.addTrack(event.track);
      }
      setRemoteStream(new MediaStream(inboundStream.getTracks()));
      setCallStatus("connected");
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal("ice-candidate", {
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const state = pc.iceConnectionState;
      if (state === "connected" || state === "completed") {
        setCallStatus("connected");
      } else if (state === "checking") {
        setCallStatus("connecting");
      } else if (state === "disconnected" || state === "failed") {
        setCallStatus("waiting");
      }
    };

    pc.onnegotiationneeded = async () => {
      try {
        makingOfferRef.current = true;
        await pc.setLocalDescription();
        if (pc.localDescription) {
          sendSignal("offer", {
            sdp: pc.localDescription.toJSON(),
          });
        }
      } catch (err) {
        console.error("WebRTC negotiation error:", err);
      } finally {
        makingOfferRef.current = false;
      }
    };

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current!);
      });
    }

    pcRef.current = pc;
    return pc;
  }, [sendSignal]);

  const startCall = useCallback(async () => {
    setMediaError(null);
    setCallStatus("starting");

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          "Camera/microphone access requires HTTPS or localhost."
        );
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
      } catch {
        // Fallback to audio-only if camera is unavailable
        stream = await navigator.mediaDevices.getUserMedia({
          video: false,
          audio: true,
        });
        setIsCameraOff(true);
        setMediaError(
          "Camera not available — joined with microphone only."
        );
      }

      localStreamRef.current = stream;
      setLocalStream(stream);
      inCallRef.current = true;
      setCallStatus("waiting");

      createPeerConnection();
      sendSignal("ready");
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Could not access camera or microphone. Please check browser permissions.";
      setMediaError(msg);
      setCallStatus("idle");
      inCallRef.current = false;
    }
  }, [createPeerConnection, sendSignal]);

  const endCall = useCallback(() => {
    cleanupMediaAndPeer(true);
    setCallStatus("ended");
  }, [cleanupMediaAndPeer]);

  const toggleMic = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMicMuted;
    localStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMicMuted(nextMuted);
  }, [isMicMuted]);

  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    const videoTracks = localStreamRef.current.getVideoTracks();
    if (videoTracks.length === 0) {
      setMediaError("No camera track available.");
      return;
    }
    const nextOff = !isCameraOff;
    videoTracks.forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  const stopScreenShare = useCallback(async () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null;
    const sender = pcRef.current
      ?.getSenders()
      .find((s) => s.track?.kind === "video");
    if (sender && camTrack) {
      await sender.replaceTrack(camTrack);
    }
    setIsScreenSharing(false);
  }, []);

  const toggleScreenShare = useCallback(async () => {
    if (!inCallRef.current || !pcRef.current) return;

    if (isScreenSharing) {
      await stopScreenShare();
      return;
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = screenStream.getVideoTracks()[0];
      if (!screenTrack) return;

      screenStreamRef.current = screenStream;
      const sender = pcRef.current
        .getSenders()
        .find((s) => s.track?.kind === "video");

      if (sender) {
        await sender.replaceTrack(screenTrack);
      } else {
        pcRef.current.addTrack(screenTrack, screenStream);
      }

      screenTrack.onended = () => {
        void stopScreenShare();
      };
      setIsScreenSharing(true);
    } catch {
      // User cancelled screen share picker
    }
  }, [isScreenSharing, stopScreenShare]);

  const handleSignal = useCallback(
    async (payload: SignalPayload) => {
      if (payload.clientId === clientId) return;

      if (payload.senderName) {
        setRemoteName(payload.senderName);
      }

      if (payload.type === "hangup") {
        setRemoteStream(null);
        setRemoteName(null);
        if (inCallRef.current) {
          setCallStatus("waiting");
        }
        return;
      }

      if (payload.type === "ready") {
        if (!inCallRef.current) return;
        const pc = createPeerConnection();
        // Mentor initiates offer when both are ready
        if (!isPolite) {
          try {
            makingOfferRef.current = true;
            await pc.setLocalDescription();
            if (pc.localDescription) {
              sendSignal("offer", { sdp: pc.localDescription.toJSON() });
            }
          } catch (err) {
            console.error("Failed to send offer on ready:", err);
          } finally {
            makingOfferRef.current = false;
          }
        }
        return;
      }

      if (payload.type === "offer" || payload.type === "answer") {
        const sdpData = payload.data?.sdp as RTCSessionDescriptionInit | undefined;
        if (!sdpData) return;

        const pc = createPeerConnection();
        const offerCollision =
          payload.type === "offer" &&
          (makingOfferRef.current || pc.signalingState !== "stable");

        ignoreOfferRef.current = !isPolite && offerCollision;
        if (ignoreOfferRef.current) return;

        try {
          await pc.setRemoteDescription(new RTCSessionDescription(sdpData));
          // Flush queued ICE candidates
          for (const candidate of pendingCandidatesRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
          }
          pendingCandidatesRef.current = [];

          if (payload.type === "offer") {
            await pc.setLocalDescription();
            if (pc.localDescription) {
              sendSignal("answer", { sdp: pc.localDescription.toJSON() });
            }
          }
          setCallStatus("connecting");
        } catch (err) {
          console.error("Error handling SDP:", err);
        }
        return;
      }

      if (payload.type === "ice-candidate") {
        const candidate = payload.data?.candidate as
          | RTCIceCandidateInit
          | undefined;
        if (!candidate) return;
        const pc = pcRef.current;
        if (!pc || !pc.remoteDescription) {
          pendingCandidatesRef.current.push(candidate);
          return;
        }
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
          if (!ignoreOfferRef.current) {
            console.error("Error adding ICE candidate:", err);
          }
        }
      }
    },
    [clientId, createPeerConnection, isPolite, sendSignal]
  );

  // Subscribe to signaling channel when STOMP is connected
  useEffect(() => {
    if (!stompClient || !isStompConnected) return;
    const sub = stompClient.subscribe(
      `/topic/session/${roomCode}/signal`,
      (msg) => {
        try {
          const parsed = JSON.parse(msg.body) as SignalPayload;
          void handleSignal(parsed);
        } catch (err) {
          console.error("Invalid signal payload:", err);
        }
      }
    );

    return () => {
      sub.unsubscribe();
    };
  }, [stompClient, isStompConnected, roomCode, handleSignal]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupMediaAndPeer(true);
    };
  }, [cleanupMediaAndPeer]);

  return {
    callStatus,
    localStream,
    remoteStream,
    remoteName,
    isMicMuted,
    isCameraOff,
    isScreenSharing,
    mediaError,
    startCall,
    endCall,
    toggleMic,
    toggleCamera,
    toggleScreenShare,
  };
}
