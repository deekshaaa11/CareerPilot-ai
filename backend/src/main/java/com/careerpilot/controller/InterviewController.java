package com.careerpilot.controller;

import com.careerpilot.dto.Dtos.StartInterviewRequest;
import com.careerpilot.dto.Dtos.SubmitAnswerRequest;
import com.careerpilot.entity.User;
import com.careerpilot.service.CareerPilotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/interviews")
public class InterviewController {

    private final CareerPilotService service;

    public InterviewController(CareerPilotService service) {
        this.service = service;
    }

    @PostMapping("/start")
    public ResponseEntity<Map<String, Object>> start(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody StartInterviewRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.startInterview(user, request));
    }

    @PostMapping("/{sessionId}/answer")
    public Map<String, Object> answer(
            @AuthenticationPrincipal User user,
            @PathVariable Long sessionId,
            @Valid @RequestBody SubmitAnswerRequest request
    ) {
        return service.submitInterviewAnswer(user, sessionId, request);
    }

    @GetMapping
    public Map<String, Object> list(@AuthenticationPrincipal User user) {
        return Map.of("sessions", service.listInterviews(user));
    }

    @DeleteMapping("/{sessionId}")
    public Map<String, Object> delete(@AuthenticationPrincipal User user, @PathVariable Long sessionId) {
        service.deleteInterview(user, sessionId);
        return Map.of("deleted", true);
    }
}
