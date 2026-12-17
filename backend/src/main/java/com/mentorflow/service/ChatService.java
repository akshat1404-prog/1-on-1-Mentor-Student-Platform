package com.mentorflow.service;

import com.mentorflow.dto.ChatDtos.ChatMessageRequest;
import com.mentorflow.dto.ChatDtos.ChatMessageResponse;
import com.mentorflow.exception.ApiException;
import com.mentorflow.model.Message;
import com.mentorflow.model.MessageType;
import com.mentorflow.model.Session;
import com.mentorflow.security.UserPrincipal;
import com.mentorflow.repository.MessageRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChatService {

    private final MessageRepository messageRepository;
    private final SessionService sessionService;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatService(
            MessageRepository messageRepository,
            SessionService sessionService,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.messageRepository = messageRepository;
        this.sessionService = sessionService;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional(readOnly = true)
    public List<ChatMessageResponse> getSessionMessages(String roomCode, UserPrincipal principal) {
        Session session = sessionService.requireParticipant(roomCode, principal.getId());
        return messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId())
                .stream()
                .map(m -> toResponse(m, session.getRoomCode()))
                .toList();
    }

    @Transactional
    public ChatMessageResponse saveAndBroadcast(
            String roomCode,
            ChatMessageRequest request,
            UserPrincipal principal
    ) {
        if (request.content() == null || request.content().isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message content cannot be empty");
        }
        Session session = sessionService.requireParticipant(roomCode, principal.getId());

        Message msg = new Message();
        msg.setSession(session);
        msg.setSenderId(principal.getId());
        msg.setSenderName(principal.getName());
        msg.setContent(request.content());
        msg.setMessageType(request.messageType() != null ? request.messageType() : MessageType.TEXT);
        msg.setLanguage(request.language());

        Message saved = messageRepository.save(msg);
        ChatMessageResponse response = toResponse(saved, session.getRoomCode());
        messagingTemplate.convertAndSend("/topic/session/" + session.getRoomCode() + "/chat", response);
        return response;
    }

    @Transactional
    public void sendSystemNotice(Session session, String content) {
        Message msg = new Message();
        msg.setSession(session);
        msg.setSenderId(null);
        msg.setSenderName("System");
        msg.setContent(content);
        msg.setMessageType(MessageType.SYSTEM);

        Message saved = messageRepository.save(msg);
        ChatMessageResponse response = toResponse(saved, session.getRoomCode());
        messagingTemplate.convertAndSend("/topic/session/" + session.getRoomCode() + "/chat", response);
    }

    private ChatMessageResponse toResponse(Message msg, String roomCode) {
        return new ChatMessageResponse(
                msg.getId(),
                roomCode,
                msg.getSenderId(),
                msg.getSenderName(),
                msg.getContent(),
                msg.getMessageType(),
                msg.getLanguage(),
                msg.getCreatedAt()
        );
    }
}
