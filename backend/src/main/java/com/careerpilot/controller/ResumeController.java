package com.careerpilot.controller;

import com.careerpilot.dto.Dtos.ResumeTextRequest;
import com.careerpilot.entity.User;
import com.careerpilot.service.CareerPilotService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

@RestController
@RequestMapping("/api/resumes")
public class ResumeController {

    private final CareerPilotService service;

    public ResumeController(CareerPilotService service) {
        this.service = service;
    }

    @PostMapping(value = "/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> analyzeMultipart(
            @AuthenticationPrincipal User user,
            @RequestPart(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "targetRole", required = false) String targetRole,
            @RequestParam(value = "resumeText", required = false) String resumeText
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.analyzeResume(user, file, resumeText, null, targetRole));
    }

    @PostMapping(value = "/analyze", consumes = MediaType.APPLICATION_JSON_VALUE)
    public ResponseEntity<Map<String, Object>> analyzeJson(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody ResumeTextRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.analyzeResume(user, null, request.resumeText(), request.fileName(), request.targetRole()));
    }

    @GetMapping
    public Map<String, Object> list(@AuthenticationPrincipal User user) {
        return Map.of("analyses", service.listResumes(user));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> delete(@AuthenticationPrincipal User user, @PathVariable Long id) {
        service.deleteResume(user, id);
        return Map.of("deleted", true);
    }
}
