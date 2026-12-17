package com.mentorflow.service;

import com.mentorflow.dto.SessionDtos.CreateSessionRequest;
import com.mentorflow.dto.SessionDtos.ParticipantDto;
import com.mentorflow.dto.SessionDtos.SessionResponse;
import com.mentorflow.exception.ApiException;
import com.mentorflow.model.Message;
import com.mentorflow.model.MessageType;
import com.mentorflow.model.Role;
import com.mentorflow.model.Session;
import com.mentorflow.model.SessionStatus;
import com.mentorflow.model.User;
import com.mentorflow.repository.MessageRepository;
import com.mentorflow.repository.SessionRepository;
import com.mentorflow.repository.UserRepository;
import com.mentorflow.security.UserPrincipal;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SessionService {

    private static final String ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SessionRepository sessionRepository;
    private final UserRepository userRepository;
    private final MessageRepository messageRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public SessionService(
            SessionRepository sessionRepository,
            UserRepository userRepository,
            MessageRepository messageRepository,
            SimpMessagingTemplate messagingTemplate
    ) {
        this.sessionRepository = sessionRepository;
        this.userRepository = userRepository;
        this.messageRepository = messageRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public SessionResponse createSession(CreateSessionRequest request, UserPrincipal principal) {
        if (principal.getRole() != Role.MENTOR) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only mentors can create sessions");
        }

        User mentor = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Mentor not found"));

        Session session = new Session();
        session.setRoomCode(generateUniqueRoomCode());
        session.setTitle(request.title().trim());
        session.setMentor(mentor);
        session.setStatus(SessionStatus.SCHEDULED);
        session.setScheduledAt(request.scheduledAt() != null ? request.scheduledAt() : Instant.now());
        session.setDurationMins(request.durationMins() != null ? request.durationMins() : 60);

        Session saved = sessionRepository.save(session);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<SessionResponse> listUserSessions(UserPrincipal principal) {
        return sessionRepository.findAllForUser(principal.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SessionResponse getSession(String roomCode, UserPrincipal principal) {
        Session session = requireParticipant(roomCode, principal.getId());
        return toResponse(session);
    }

    @Transactional
    public SessionResponse joinSession(String roomCode, UserPrincipal principal) {
        Session session = sessionRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found for room code: " + roomCode));

        if (session.getStatus() == SessionStatus.ENDED) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "This session has already ended");
        }

        User currentUser = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        boolean isMentor = session.getMentor().getId().equals(currentUser.getId());
        if (isMentor) {
            if (session.getStatus() == SessionStatus.SCHEDULED) {
                session.setStatus(SessionStatus.ACTIVE);
                sessionRepository.save(session);
            }
            return toResponse(session);
        }

        if (currentUser.getRole() != Role.STUDENT) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the assigned mentor or a student can join this 1-on-1 session");
        }

        if (session.getStudent() == null) {
            session.setStudent(currentUser);
            session.setStatus(SessionStatus.ACTIVE);
            sessionRepository.save(session);
            publishSystemMessage(session, currentUser.getName() + " joined the session");
        } else if (!session.getStudent().getId().equals(currentUser.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "This 1-on-1 session already has another student");
        } else if (session.getStatus() == SessionStatus.SCHEDULED) {
            session.setStatus(SessionStatus.ACTIVE);
            sessionRepository.save(session);
        }

        return toResponse(session);
    }

    @Transactional
    public SessionResponse endSession(String roomCode, UserPrincipal principal) {
        Session session = sessionRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found"));

        if (!session.getMentor().getId().equals(principal.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Only the session mentor can end the session");
        }

        if (session.getStatus() != SessionStatus.ENDED) {
            session.setStatus(SessionStatus.ENDED);
            sessionRepository.save(session);
            publishSystemMessage(session, "Session ended by mentor " + principal.getName());
        }

        return toResponse(session);
    }

    @Transactional(readOnly = true)
    public Session requireParticipant(String roomCode, UUID userId) {
        Session session = sessionRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Session not found"));

        boolean isMentor = session.getMentor().getId().equals(userId);
        boolean isStudent = session.getStudent() != null && session.getStudent().getId().equals(userId);

        if (!isMentor && !isStudent) {
            throw new ApiException(HttpStatus.FORBIDDEN, "You are not a participant in this session");
        }
        return session;
    }

    private void publishSystemMessage(Session session, String text) {
        Message msg = new Message();
        msg.setSession(session);
        msg.setSenderId(null);
        msg.setSenderName("System");
        msg.setContent(text);
        msg.setMessageType(MessageType.SYSTEM);
        Message saved = messageRepository.save(msg);

        var dto = new com.mentorflow.dto.ChatDtos.ChatMessageResponse(
                saved.getId(),
                session.getRoomCode(),
                null,
                "System",
                saved.getContent(),
                MessageType.SYSTEM,
                null,
                saved.getCreatedAt()
        );
        messagingTemplate.convertAndSend("/topic/session/" + session.getRoomCode() + "/chat", dto);
    }

    private String generateUniqueRoomCode() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder(8);
            for (int i = 0; i < 8; i++) {
                sb.append(ROOM_CODE_CHARS.charAt(RANDOM.nextInt(ROOM_CODE_CHARS.length())));
            }
            String code = sb.toString();
            if (!sessionRepository.existsByRoomCodeIgnoreCase(code)) {
                return code;
            }
        }
        throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not generate a unique room code");
    }

    private SessionResponse toResponse(Session session) {
        ParticipantDto mentorDto = toParticipant(session.getMentor());
        ParticipantDto studentDto = session.getStudent() != null ? toParticipant(session.getStudent()) : null;
        return new SessionResponse(
                session.getId(),
                session.getRoomCode(),
                session.getTitle(),
                session.getStatus(),
                session.getScheduledAt(),
                session.getDurationMins(),
                session.getCreatedAt(),
                mentorDto,
                studentDto
        );
    }

    private ParticipantDto toParticipant(User user) {
        return new ParticipantDto(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getRole().name()
        );
    }
}
