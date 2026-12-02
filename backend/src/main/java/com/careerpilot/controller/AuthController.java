package com.careerpilot.controller;

import com.careerpilot.dto.Dtos.LoginRequest;
import com.careerpilot.dto.Dtos.RegisterRequest;
import com.careerpilot.service.AiAnalysisService;
import com.careerpilot.service.CareerPilotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final CareerPilotService service;
    private final AiAnalysisService aiService;

    public AuthController(CareerPilotService service, AiAnalysisService aiService) {
        this.service = service;
        this.aiService = aiService;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("ok", true, "aiConfigured", aiService.isAiConfigured());
    }

    @PostMapping("/auth/register")
    public ResponseEntity<Map<String, Object>> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.register(request));
    }

    @PostMapping("/auth/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest request) {
        return service.login(request);
    }
}
