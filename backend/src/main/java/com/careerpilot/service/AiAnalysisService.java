package com.careerpilot.service;

import com.careerpilot.exception.GlobalExceptionHandler.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

@Service
public class AiAnalysisService {

    private final ObjectProvider<ChatClient.Builder> chatClientBuilderProvider;
    private final ObjectMapper objectMapper;
    private final String apiKey;
    private final String modelName;
    private final RestClient restClient;

    public AiAnalysisService(
            ObjectProvider<ChatClient.Builder> chatClientBuilderProvider,
            ObjectMapper objectMapper,
            @Value("${app.ai.api-key:}") String apiKey,
            @Value("${app.ai.model:gemini-2.5-flash}") String modelName
    ) {
        this.chatClientBuilderProvider = chatClientBuilderProvider;
        this.objectMapper = objectMapper;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.modelName = modelName;
        this.restClient = RestClient.create();
    }

    public boolean isAiConfigured() {
        return !apiKey.isEmpty() && !"MY_GEMINI_API_KEY".equals(apiKey);
    }

    private String generateStructuredJson(String systemInstruction, String userPrompt) {
        if (!isAiConfigured()) {
            throw new ApiException(
                    "AI API key is not configured. Set GEMINI_API_KEY in environment variables.",
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "AI_API_KEY_MISSING"
            );
        }

        ChatClient.Builder builder = chatClientBuilderProvider.getIfAvailable();
        if (builder != null) {
            try {
                String content = builder.build()
                        .prompt()
                        .system(systemInstruction + " Return valid JSON only without markdown fences.")
                        .user(userPrompt)
                        .call()
                        .content();
                if (content != null && !content.isBlank()) {
                    return stripMarkdownFences(content);
                }
            } catch (Exception ignored) {
                // Fall through to direct Gemini REST API call if Vertex ADC is not configured
            }
        }

        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                    + modelName + ":generateContent?key=" + apiKey;

            Map<String, Object> payload = Map.of(
                    "systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))),
                    "contents", List.of(Map.of("parts", List.of(Map.of("text", userPrompt)))),
                    "generationConfig", Map.of("responseMimeType", "application/json")
            );

            String rawResponse = restClient.post()
                    .uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(rawResponse);
            String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText();
            if (text == null || text.isBlank()) {
                throw new ApiException("AI provider returned an empty response.", HttpStatus.BAD_GATEWAY, "AI_EMPTY_RESPONSE");
            }
            return stripMarkdownFences(text);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException("AI request failed: " + ex.getMessage(), HttpStatus.BAD_GATEWAY, "AI_UPSTREAM_ERROR");
        }
    }

    public JsonNode analyzeResume(String resumeText, String targetRole, List<String> profileSkills) {
        String system = "You are a senior technical recruiter and ATS specialist. Return JSON with keys: " +
                "overallScore (int 0-100), extractedSkills (string[]), missingSkills (string[]), " +
                "educationSummary (string), experienceSummary (string), strengths (string[]), " +
                "improvements (string[]), atsFeedback (string).";
        String user = "Target Role: " + targetRole + "\nProfile Skills: " + String.join(", ", profileSkills)
                + "\n\nResume Content:\n" + resumeText.substring(0, Math.min(resumeText.length(), 24000));
        return parseJson(generateStructuredJson(system, user));
    }

    public JsonNode generateInterviewQuestions(String jobRole, String category, String difficulty, List<String> skills, int count) {
        String system = "You are an engineering hiring manager. Return a JSON array of " + count + " objects, each with keys: " +
                "category ('TECHNICAL' or 'HR'), questionText (string), expectedPoints (string[]).";
        String user = "Target Role: " + jobRole + "\nCategory: " + category + "\nDifficulty: " + difficulty
                + "\nSkills: " + String.join(", ", skills);
        return parseJson(generateStructuredJson(system, user));
    }

    public JsonNode evaluateInterviewAnswer(String jobRole, String category, String questionText, List<String> expectedPoints, String answer) {
        String system = "You are a technical and behavioral interviewer. Return JSON with keys: " +
                "score (int 0-100), feedback (string), strengths (string[]), improvements (string[]), suggestedAnswer (string).";
        String user = "Role: " + jobRole + "\nCategory: " + category + "\nQuestion: " + questionText
                + "\nExpected Points: " + String.join("; ", expectedPoints) + "\nCandidate Answer: " + answer;
        return parseJson(generateStructuredJson(system, user));
    }

    public JsonNode generateCareerRoadmap(List<String> skills, int expYears, String education, String careerGoal, String resumeSummary) {
        String system = "You are a principal engineering career advisor. Return JSON with keys: summary (string), " +
                "recommendedRoles ([{title, matchScore, salaryRange, reasoning, requiredSkills}]), " +
                "skillGaps ([{skill, priority, reason}]), technologiesToLearn ([{name, category, reason, estimatedWeeks}]), " +
                "learningRoadmap ([{phase, duration, focus, milestones, resources}]).";
        String user = "Skills: " + String.join(", ", skills) + "\nExperience Years: " + expYears
                + "\nEducation: " + education + "\nCareer Goal: " + careerGoal
                + (resumeSummary != null ? "\nRecent Resume Summary: " + resumeSummary : "");
        return parseJson(generateStructuredJson(system, user));
    }

    private JsonNode parseJson(String raw) {
        try {
            return objectMapper.readTree(raw);
        } catch (Exception ex) {
            throw new ApiException("AI response was not valid JSON.", HttpStatus.BAD_GATEWAY, "AI_PARSE_ERROR");
        }
    }

    private String stripMarkdownFences(String text) {
        String trimmed = text.trim();
        if (trimmed.startsWith("```")) {
            int firstNewline = trimmed.indexOf('\n');
            if (firstNewline > 0) {
                trimmed = trimmed.substring(firstNewline + 1);
            }
            if (trimmed.endsWith("```")) {
                trimmed = trimmed.substring(0, trimmed.length() - 3);
            }
        }
        return trimmed.trim();
    }
}
