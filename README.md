# MentorFlow

A 1-on-1 Mentor–Student live coding platform with a shared Monaco editor, WebRTC peer-to-peer video/audio/screen-sharing, and persistent session chat.

## Tech Stack
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS, `@monaco-editor/react`, `@stomp/stompjs` + `sockjs-client`, `lucide-react`
- **Backend:** Spring Boot 3.4, Java 17+, Spring Web, Spring Security (JWT), Spring WebSocket (STOMP), Spring Data JPA
- **Database:** PostgreSQL 16

---

## Local Setup

### 1. Start PostgreSQL
From the project root:
```bash
docker compose up -d
```
This starts PostgreSQL on `localhost:5432` with database `mentorflow`, user `mentorflow`, password `mentorflow_pass`.

### 2. Run the Spring Boot Backend
```bash
cd backend
mvn spring-boot:run
```
The API and STOMP WebSocket server start on `http://localhost:8080`.

### 3. Run the Next.js Frontend
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

---

## Core Flow Verification

1. **Register a Mentor & Student:**
   - Open `http://localhost:3000/register`, create a **Mentor** account.
   - Open an incognito/second browser window, go to `http://localhost:3000/register`, and create a **Student** account.
2. **Create & Join a Session:**
   - On the Mentor's `/dashboard`, click **Create Session**, enter a title, and copy the room code or invite link.
   - On the Student's `/dashboard`, paste the room code or invite link into **Join** (or open `/session/<ROOM_CODE>` directly).
3. **Collaborate in `/session/[roomCode]`:**
   - **Code Editor:** Type in either browser—changes sync in real time (~150ms debounce) without jumping the other user's cursor, and the latest snapshot is saved in PostgreSQL (`code_snapshots`). Click **Run** to execute JavaScript in the browser output console.
   - **Chat:** Send text or toggle **Send as Code** to share formatted snippets. Join and end events appear automatically as `SYSTEM` notices.
   - **Video Call:** Click **Join Video Call** in both windows to establish a peer-to-peer WebRTC connection over STOMP signaling (`stun:stun.l.google.com:19302`), with mic mute, camera toggle, and screen sharing.

---

## API Quick Test (cURL)

```bash
# Register a mentor
curl -X POST http://localhost:8080/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice Mentor","email":"alice@example.com","password":"password123","role":"MENTOR"}'

# Login and copy the returned JWT token
curl -X POST http://localhost:8080/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"alice@example.com","password":"password123"}'

# Create a session (replace <TOKEN>)
curl -X POST http://localhost:8080/api/sessions \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"title":"Spring Boot & React Pairing","durationMins":60}'
```
