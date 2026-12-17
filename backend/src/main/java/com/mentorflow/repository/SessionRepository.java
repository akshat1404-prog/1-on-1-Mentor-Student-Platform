package com.mentorflow.repository;

import com.mentorflow.model.Session;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SessionRepository extends JpaRepository<Session, UUID> {

    @EntityGraph(attributePaths = {"mentor", "student"})
    Optional<Session> findByRoomCodeIgnoreCase(String roomCode);

    @Query("SELECT COUNT(s) > 0 FROM Session s WHERE LOWER(s.roomCode) = LOWER(:roomCode)")
    boolean existsByRoomCodeIgnoreCase(@Param("roomCode") String roomCode);

    @EntityGraph(attributePaths = {"mentor", "student"})
    @Query("SELECT s FROM Session s WHERE s.mentor.id = :userId OR s.student.id = :userId ORDER BY s.createdAt DESC")
    List<Session> findAllForUser(@Param("userId") UUID userId);
}
