package com.careerpilot.repository;

import com.careerpilot.entity.CareerRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CareerRecommendationRepository extends JpaRepository<CareerRecommendation, Long> {
    List<CareerRecommendation> findByUserIdOrderByIdDesc(Long userId);
    Optional<CareerRecommendation> findByIdAndUserId(Long id, Long userId);
    long countByUserId(Long userId);
}
