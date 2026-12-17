package com.mentorflow.controller;

import com.mentorflow.dto.ChatDtos.ChatMessageResponse;
import com.mentorflow.dto.CodeDtos.CodeSnapshotResponse;
import com.mentorflow.dto.SessionDtos.CreateSessionRequest;
import com.mentorflow.dto.SessionDtos.SessionResponse;
import com.mentorflow.security.UserPrincipal;
import com.mentorflow.service.ChatService;
import com.mentorflow.service.CodeService;
import com.mentorflow.service.SessionService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService sessionService;
    private final ChatService chatService;
    private final CodeService codeService;

    public SessionController(
            SessionService sessionService,
            ChatService chatService,
            CodeService codeService
    ) {
        this.sessionService = sessionService;
        this.chatService = chatService;
        this.codeService = codeService;
    }

    @GetMapping
    public ResponseEntity<List<SessionResponse>> listSessions(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(sessionService.listUserSessions(principal));
    }

    @PostMapping
    public ResponseEntity<SessionResponse> createSession(
            @Valid @RequestBody CreateSessionRequest request,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(sessionService.createSession(request, principal));
    }

    @GetMapping("/{roomCode}")
    public ResponseEntity<SessionResponse> getSession(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(sessionService.getSession(roomCode, principal));
    }

    @PostMapping("/{roomCode}/join")
    public ResponseEntity<SessionResponse> joinSession(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(sessionService.joinSession(roomCode, principal));
    }

    @PostMapping("/{roomCode}/end")
    public ResponseEntity<SessionResponse> endSession(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(sessionService.endSession(roomCode, principal));
    }

    @GetMapping("/{roomCode}/messages")
    public ResponseEntity<List<ChatMessageResponse>> getMessages(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(chatService.getSessionMessages(roomCode, principal));
    }

    @GetMapping("/{roomCode}/code")
    public ResponseEntity<CodeSnapshotResponse> getCodeSnapshot(
            @PathVariable String roomCode,
            @AuthenticationPrincipal UserPrincipal principal
    ) {
        return ResponseEntity.ok(codeService.getOrCreateSnapshot(roomCode, principal));
    }
}
