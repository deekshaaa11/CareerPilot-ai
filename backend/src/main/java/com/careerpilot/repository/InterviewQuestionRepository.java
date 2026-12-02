package com.careerpilot.repository;

import com.careerpilot.entity.InterviewQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface InterviewQuestionRepository extends JpaRepository<InterviewQuestion, Long> {
    Optional<InterviewQuestion> findByIdAndSessionId(Long id, Long sessionId);
}
