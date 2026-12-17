export type Role = "MENTOR" | "STUDENT";

export type SessionStatus = "SCHEDULED" | "ACTIVE" | "ENDED";

export type MessageType = "TEXT" | "CODE" | "SYSTEM";

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Participant {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Session {
  id: string;
  roomCode: string;
  title: string;
  status: SessionStatus;
  scheduledAt: string;
  durationMins: number;
  createdAt: string;
  mentor: Participant;
  student: Participant | null;
}

export interface ChatMessage {
  id: string;
  roomCode: string;
  senderId: string | null;
  senderName: string;
  content: string;
  messageType: MessageType;
  language: string | null;
  createdAt: string;
}

export interface CursorPosition {
  lineNumber: number;
  column: number;
}

export interface CodeSyncPayload {
  roomCode: string;
  senderId?: string;
  senderName?: string;
  clientId: string;
  language: string;
  content: string;
  cursor: CursorPosition | null;
  revision: number;
}

export interface CodeSnapshot {
  id: string;
  roomCode: string;
  language: string;
  content: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface SignalPayload {
  type: "ready" | "offer" | "answer" | "ice-candidate" | "hangup";
  senderId?: string;
  senderName?: string;
  clientId: string;
  data?: Record<string, unknown>;
}
