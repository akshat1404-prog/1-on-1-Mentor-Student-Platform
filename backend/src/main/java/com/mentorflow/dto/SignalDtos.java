package com.mentorflow.dto;

import java.util.Map;
import java.util.UUID;

public final class SignalDtos {

    private SignalDtos() {}

    public record SignalMessage(
            String type,
            UUID senderId,
            String senderName,
            String clientId,
            Map<String, Object> data
    ) {}
}
