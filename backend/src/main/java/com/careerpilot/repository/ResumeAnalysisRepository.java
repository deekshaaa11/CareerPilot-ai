package com.careerpilot.repository;

import com.careerpilot.entity.ResumeAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ResumeAnalysisRepository extends JpaRepository<ResumeAnalysis, Long> {
    List<ResumeAnalysis> findByUserIdOrderByIdDesc(Long userId);
    Optional<ResumeAnalysis> findByIdAndUserId(Long id, Long userId);
    long countByUserId(Long userId);
}
