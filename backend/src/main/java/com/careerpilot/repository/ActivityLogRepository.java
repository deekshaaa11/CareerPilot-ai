package com.careerpilot.repository;

import com.careerpilot.entity.ActivityLog;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {
    List<ActivityLog> findTop12ByUserIdOrderByIdDesc(Long userId);
}
