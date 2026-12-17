import { Client, IMessage, StompSubscription } from "@stomp/stompjs";
import SockJS from "sockjs-client";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:8080";

export type ConnectionState = "connecting" | "connected" | "disconnected";

export function createStompClient(
  token: string,
  onStatusChange: (state: ConnectionState) => void
): Client {
  const client = new Client({
    webSocketFactory: () => new SockJS(`${API_BASE}/ws`),
    connectHeaders: {
      Authorization: `Bearer ${token}`,
    },
    reconnectDelay: 3000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    onConnect: () => onStatusChange("connected"),
    onDisconnect: () => onStatusChange("disconnected"),
    onWebSocketClose: () => onStatusChange("disconnected"),
    onStompError: (frame) => {
      console.error("STOMP error:", frame.headers["message"], frame.body);
      onStatusChange("disconnected");
    },
  });

  onStatusChange("connecting");
  return client;
}

export function subscribeJson<T>(
  client: Client,
  destination: string,
  handler: (payload: T) => void
): StompSubscription {
  return client.subscribe(destination, (msg: IMessage) => {
    try {
      const parsed = JSON.parse(msg.body) as T;
      handler(parsed);
    } catch (err) {
      console.error("Failed to parse STOMP message on", destination, err);
    }
  });
}
