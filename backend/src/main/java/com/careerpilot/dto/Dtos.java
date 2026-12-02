package com.careerpilot.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.List;

public final class Dtos {

    public record RegisterRequest(
            @NotBlank @Size(min = 2, max = 100) String fullName,
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 120) String password,
            String targetRole
    ) {}

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password
    ) {}

    public record ProfileUpdateRequest(
            @NotBlank @Size(min = 2, max = 100) String fullName,
            String headline,
            String targetRole,
            @Min(0) @Max(50) int experienceYears,
            List<String> skills,
            String education,
            String bio
    ) {}

    public record ResumeTextRequest(
            @NotBlank String resumeText,
            String fileName,
            String targetRole
    ) {}

    public record StartInterviewRequest(
            String jobRole,
            String category,
            String difficulty,
            @Min(2) @Max(8) int questionCount,
            List<String> skills
    ) {}

    public record SubmitAnswerRequest(
            Long questionId,
            @NotBlank @Size(min = 10) String answer
    ) {}

    public record CareerRecommendRequest(
            String careerGoal,
            List<String> skills
    ) {}
}
