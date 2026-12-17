package com.mentorflow.dto;

import java.time.Instant;
import java.util.UUID;

public final class CodeDtos {

    private CodeDtos() {}

    public record CursorPosition(
            int lineNumber,
            int column
    ) {}

    public record CodeSyncMessage(
            String roomCode,
            UUID senderId,
            String senderName,
            String clientId,
            String language,
            String content,
            CursorPosition cursor,
            long revision
    ) {}

    public record CodeSnapshotResponse(
            UUID id,
            String roomCode,
            String language,
            String content,
            UUID updatedBy,
            Instant updatedAt
    ) {}
}
