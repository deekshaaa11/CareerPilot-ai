package com.careerpilot.controller;

import com.careerpilot.dto.Dtos.ProfileUpdateRequest;
import com.careerpilot.entity.User;
import com.careerpilot.service.CareerPilotService;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class ProfileAndDashboardController {

    private final CareerPilotService service;

    public ProfileAndDashboardController(CareerPilotService service) {
        this.service = service;
    }

    @GetMapping("/profile")
    public Map<String, Object> getProfile(@AuthenticationPrincipal User user) {
        return Map.of("user", service.toUserMap(user));
    }

    @PutMapping("/profile")
    public Map<String, Object> updateProfile(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody ProfileUpdateRequest request
    ) {
        return service.updateProfile(user, request);
    }

    @GetMapping("/dashboard")
    public Map<String, Object> getDashboard(@AuthenticationPrincipal User user) {
        return service.getDashboard(user);
    }
}
