package com.mentorflow.service;

import com.mentorflow.dto.CodeDtos.CodeSnapshotResponse;
import com.mentorflow.dto.CodeDtos.CodeSyncMessage;
import com.mentorflow.model.CodeSnapshot;
import com.mentorflow.model.Session;
import com.mentorflow.repository.CodeSnapshotRepository;
import com.mentorflow.security.UserPrincipal;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CodeService {

    private static final String DEFAULT_LANGUAGE = "javascript";
    private static final String DEFAULT_CONTENT = """
            // Welcome to MentorFlow!
            // Both mentor and student can edit this code in real time.

            function greet(name) {
              return `Hello, ${name}! Ready to pair program?`;
            }

            console.log(greet("Student"));
            """;

    private final CodeSnapshotRepository codeSnapshotRepository;
    private final SessionService sessionService;

    public CodeService(CodeSnapshotRepository codeSnapshotRepository, SessionService sessionService) {
        this.codeSnapshotRepository = codeSnapshotRepository;
        this.sessionService = sessionService;
    }

    @Transactional
    public CodeSnapshotResponse getOrCreateSnapshot(String roomCode, UserPrincipal principal) {
        Session session = sessionService.requireParticipant(roomCode, principal.getId());
        CodeSnapshot snapshot = codeSnapshotRepository.findBySessionId(session.getId())
                .orElseGet(() -> {
                    CodeSnapshot created = new CodeSnapshot();
                    created.setSession(session);
                    created.setLanguage(DEFAULT_LANGUAGE);
                    created.setContent(DEFAULT_CONTENT);
                    created.setUpdatedBy(principal.getId());
                    return codeSnapshotRepository.save(created);
                });
        return toResponse(snapshot, session.getRoomCode());
    }

    @Transactional
    public CodeSyncMessage saveAndBuildSync(
            String roomCode,
            CodeSyncMessage incoming,
            UserPrincipal principal
    ) {
        Session session = sessionService.requireParticipant(roomCode, principal.getId());

        String language = (incoming.language() != null && !incoming.language().isBlank())
                ? incoming.language()
                : DEFAULT_LANGUAGE;
        String content = incoming.content() != null ? incoming.content() : "";

        CodeSnapshot snapshot = codeSnapshotRepository.findBySessionId(session.getId())
                .orElseGet(() -> {
                    CodeSnapshot created = new CodeSnapshot();
                    created.setSession(session);
                    return created;
                });

        snapshot.setLanguage(language);
        snapshot.setContent(content);
        snapshot.setUpdatedBy(principal.getId());
        codeSnapshotRepository.save(snapshot);

        return new CodeSyncMessage(
                session.getRoomCode(),
                principal.getId(),
                principal.getName(),
                incoming.clientId(),
                language,
                content,
                incoming.cursor(),
                incoming.revision()
        );
    }

    private CodeSnapshotResponse toResponse(CodeSnapshot snapshot, String roomCode) {
        return new CodeSnapshotResponse(
                snapshot.getId(),
                roomCode,
                snapshot.getLanguage(),
                snapshot.getContent(),
                snapshot.getUpdatedBy(),
                snapshot.getUpdatedAt()
        );
    }
}
