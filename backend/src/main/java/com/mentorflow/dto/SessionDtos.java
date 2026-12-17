package com.mentorflow.dto;

import com.mentorflow.model.SessionStatus;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class SessionDtos {

    private SessionDtos() {}

    public record CreateSessionRequest(
            @NotBlank(message = "Session title is required")
            @Size(min = 3, max = 200, message = "Title must be between 3 and 200 characters")
            String title,

            Instant scheduledAt,

            @Min(value = 15, message = "Duration must be at least 15 minutes")
            @Max(value = 240, message = "Duration cannot exceed 240 minutes")
            Integer durationMins
    ) {}

    public record ParticipantDto(
            UUID id,
            String name,
            String email,
            String role
    ) {}

    public record SessionResponse(
            UUID id,
            String roomCode,
            String title,
            SessionStatus status,
            Instant scheduledAt,
            Integer durationMins,
            Instant createdAt,
            ParticipantDto mentor,
            ParticipantDto student
    ) {}
}
