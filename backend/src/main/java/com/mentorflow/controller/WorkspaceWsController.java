package com.mentorflow.controller;

import com.mentorflow.dto.ChatDtos.ChatMessageRequest;
import com.mentorflow.dto.CodeDtos.CodeSyncMessage;
import com.mentorflow.dto.SignalDtos.SignalMessage;
import com.mentorflow.security.UserPrincipal;
import com.mentorflow.service.ChatService;
import com.mentorflow.service.CodeService;
import com.mentorflow.service.SessionService;
import java.security.Principal;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;

@Controller
public class WorkspaceWsController {

    private final CodeService codeService;
    private final ChatService chatService;
    private final SessionService sessionService;
    private final SimpMessagingTemplate messagingTemplate;

    public WorkspaceWsController(
            CodeService codeService,
            ChatService chatService,
            SessionService sessionService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.codeService = codeService;
        this.chatService = chatService;
        this.sessionService = sessionService;
        this.messagingTemplate = messagingTemplate;
    }

    @MessageMapping("/session/{roomCode}/code")
    public void handleCodeSync(
            @DestinationVariable String roomCode,
            @Payload CodeSyncMessage payload,
            Principal principal
    ) {
        UserPrincipal user = extractUser(principal);
        CodeSyncMessage broadcast = codeService.saveAndBuildSync(roomCode, payload, user);
        messagingTemplate.convertAndSend("/topic/session/" + broadcast.roomCode() + "/code", broadcast);
    }

    @MessageMapping("/session/{roomCode}/chat")
    public void handleChatMessage(
            @DestinationVariable String roomCode,
            @Payload ChatMessageRequest payload,
            Principal principal
    ) {
        UserPrincipal user = extractUser(principal);
        chatService.saveAndBroadcast(roomCode, payload, user);
    }

    @MessageMapping("/session/{roomCode}/signal")
    public void handleSignal(
            @DestinationVariable String roomCode,
            @Payload SignalMessage payload,
            Principal principal
    ) {
        UserPrincipal user = extractUser(principal);
        var session = sessionService.requireParticipant(roomCode, user.getId());

        SignalMessage enriched = new SignalMessage(
                payload.type(),
                user.getId(),
                user.getName(),
                payload.clientId(),
                payload.data()
        );
        messagingTemplate.convertAndSend("/topic/session/" + session.getRoomCode() + "/signal", enriched);
    }

    private UserPrincipal extractUser(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof UserPrincipal userPrincipal) {
            return userPrincipal;
        }
        throw new IllegalStateException("Unauthenticated WebSocket message");
    }
}
