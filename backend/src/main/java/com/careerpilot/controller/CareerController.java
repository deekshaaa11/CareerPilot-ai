package com.careerpilot.controller;

import com.careerpilot.dto.Dtos.CareerRecommendRequest;
import com.careerpilot.entity.User;
import com.careerpilot.service.CareerPilotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/careers")
public class CareerController {

    private final CareerPilotService service;

    public CareerController(CareerPilotService service) {
        this.service = service;
    }

    @PostMapping("/recommend")
    public ResponseEntity<Map<String, Object>> recommend(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody CareerRecommendRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.generateCareerRoadmap(user, request));
    }

    @GetMapping
    public Map<String, Object> list(@AuthenticationPrincipal User user) {
        return Map.of("recommendations", service.listCareers(user));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        service.deleteCareer(user, id);
        return Map.of("deleted", true);
    }
}
