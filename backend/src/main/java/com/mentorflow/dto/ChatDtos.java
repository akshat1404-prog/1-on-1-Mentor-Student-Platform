package com.mentorflow.dto;

import com.mentorflow.model.MessageType;
import java.time.Instant;
import java.util.UUID;

public final class ChatDtos {

    private ChatDtos() {}

    public record ChatMessageRequest(
            String content,
            MessageType messageType,
            String language
    ) {}

    public record ChatMessageResponse(
            UUID id,
            String roomCode,
            UUID senderId,
            String senderName,
            String content,
            MessageType messageType,
            String language,
            Instant createdAt
    ) {}
}
