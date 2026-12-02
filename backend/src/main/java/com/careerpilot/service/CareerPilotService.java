package com.careerpilot.service;

import com.careerpilot.config.JwtService;
import com.careerpilot.dto.Dtos.*;
import com.careerpilot.entity.*;
import com.careerpilot.exception.GlobalExceptionHandler.ApiException;
import com.careerpilot.repository.*;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;

@Service
public class CareerPilotService {

    private final UserRepository userRepo;
    private final ResumeAnalysisRepository resumeRepo;
    private final InterviewSessionRepository interviewRepo;
    private final InterviewQuestionRepository questionRepo;
    private final CareerRecommendationRepository careerRepo;
    private final ActivityLogRepository activityRepo;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PdfExtractorService pdfExtractor;
    private final AiAnalysisService aiService;
    private final ObjectMapper mapper;

    public CareerPilotService(
            UserRepository userRepo,
            ResumeAnalysisRepository resumeRepo,
            InterviewSessionRepository interviewRepo,
            InterviewQuestionRepository questionRepo,
            CareerRecommendationRepository careerRepo,
            ActivityLogRepository activityRepo,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            PdfExtractorService pdfExtractor,
            AiAnalysisService aiService,
            ObjectMapper mapper
    ) {
        this.userRepo = userRepo;
        this.resumeRepo = resumeRepo;
        this.interviewRepo = interviewRepo;
        this.questionRepo = questionRepo;
        this.careerRepo = careerRepo;
        this.activityRepo = activityRepo;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.pdfExtractor = pdfExtractor;
        this.aiService = aiService;
        this.mapper = mapper;
    }

    @Transactional
    public Map<String, Object> register(RegisterRequest req) {
        String email = req.email().trim().toLowerCase();
        if (userRepo.existsByEmail(email)) {
            throw new ApiException("An account with this email already exists.", HttpStatus.CONFLICT, "EMAIL_EXISTS");
        }
        User user = new User();
        user.setFullName(req.fullName().trim());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setTargetRole(req.targetRole() != null && !req.targetRole().isBlank()
                ? req.targetRole().trim() : "Full-Stack Java Developer");
        user.setSkillsJson(toJson(List.of("Java", "Spring Boot", "MySQL", "React", "REST APIs")));
        user = userRepo.save(user);

        logActivity(user, "AUTH", "Workspace account created", "Registered with target role " + user.getTargetRole());
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return Map.of("token", token, "user", toUserMap(user));
    }

    public Map<String, Object> login(LoginRequest req) {
        String email = req.email().trim().toLowerCase();
        User user = userRepo.findByEmail(email)
                .orElseThrow(() -> new ApiException("Invalid email or password.", HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS"));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw new ApiException("Invalid email or password.", HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS");
        }
        String token = jwtService.generateToken(user.getId(), user.getEmail());
        return Map.of("token", token, "user", toUserMap(user));
    }

    @Transactional
    public Map<String, Object> updateProfile(User current, ProfileUpdateRequest req) {
        User user = userRepo.findById(current.getId())
                .orElseThrow(() -> new ApiException("User not found.", HttpStatus.NOT_FOUND, "USER_NOT_FOUND"));
        user.setFullName(req.fullName().trim());
        user.setHeadline(req.headline() == null ? "" : req.headline().trim());
        user.setTargetRole(req.targetRole() == null || req.targetRole().isBlank()
                ? user.getTargetRole() : req.targetRole().trim());
        user.setExperienceYears(req.experienceYears());
        user.setSkillsJson(toJson(req.skills() == null ? List.of() : req.skills()));
        user.setEducation(req.education() == null ? "" : req.education().trim());
        user.setBio(req.bio() == null ? "" : req.bio().trim());
        user = userRepo.save(user);

        logActivity(user, "PROFILE", "Profile updated", "Target role: " + user.getTargetRole());
        return Map.of("user", toUserMap(user));
    }

    public Map<String, Object> getDashboard(User user) {
        List<ResumeAnalysis> resumes = resumeRepo.findByUserIdOrderByIdDesc(user.getId());
        List<InterviewSession> interviews = interviewRepo.findByUserIdOrderByIdDesc(user.getId());
        List<CareerRecommendation> careers = careerRepo.findByUserIdOrderByIdDesc(user.getId());
        List<ActivityLog> logs = activityRepo.findTop12ByUserIdOrderByIdDesc(user.getId());

        Integer avgResume = resumes.isEmpty() ? null :
                (int) Math.round(resumes.stream().mapToInt(ResumeAnalysis::getOverallScore).average().orElse(0));
        List<InterviewSession> scored = interviews.stream().filter(i -> i.getOverallScore() != null).toList();
        Integer avgInterview = scored.isEmpty() ? null :
                (int) Math.round(scored.stream().mapToInt(InterviewSession::getOverallScore).average().orElse(0));

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalResumes", resumeRepo.countByUserId(user.getId()));
        stats.put("avgResumeScore", avgResume);
        stats.put("totalInterviews", interviewRepo.countByUserId(user.getId()));
        stats.put("completedInterviews", interviewRepo.countByUserIdAndStatus(user.getId(), "COMPLETED"));
        stats.put("avgInterviewScore", avgInterview);
        stats.put("totalRoadmaps", careerRepo.countByUserId(user.getId()));

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("stats", stats);
        result.put("recentResumes", resumes.stream().limit(10).map(this::toResumeMap).toList());
        result.put("recentInterviews", interviews.stream().limit(10).map(this::toInterviewMap).toList());
        result.put("latestCareer", careers.isEmpty() ? null : toCareerMap(careers.get(0)));
        result.put("recentActivities", logs.stream().map(this::toActivityMap).toList());
        return result;
    }

    @Transactional
    public Map<String, Object> analyzeResume(User user, MultipartFile file, String pastedText, String fileName, String targetRole) {
        String resolvedRole = (targetRole == null || targetRole.isBlank()) ? user.getTargetRole() : targetRole.trim();
        String extractedText;
        String resolvedFileName;

        if (file != null && !file.isEmpty()) {
            resolvedFileName = file.getOriginalFilename() == null ? "resume.pdf" : file.getOriginalFilename();
            extractedText = pdfExtractor.extractText(file);
        } else if (pastedText != null && pastedText.trim().length() >= 40) {
            resolvedFileName = (fileName == null || fileName.isBlank()) ? "pasted-resume.txt" : fileName.trim();
            extractedText = pastedText.trim();
        } else {
            throw new ApiException("Please upload a valid PDF resume or provide resume text.", HttpStatus.BAD_REQUEST, "RESUME_INPUT_REQUIRED");
        }

        if (extractedText.length() < 40) {
            throw new ApiException("Extracted text is too short to analyze.", HttpStatus.UNPROCESSABLE_ENTITY, "PDF_TEXT_TOO_SHORT");
        }

        List<String> profileSkills = fromJsonList(user.getSkillsJson());
        JsonNode aiResult = aiService.analyzeResume(extractedText, resolvedRole, profileSkills);

        ResumeAnalysis entity = new ResumeAnalysis();
        entity.setUser(user);
        entity.setFileName(resolvedFileName);
        entity.setTargetRole(resolvedRole);
        entity.setExtractedText(extractedText);
        entity.setOverallScore(Math.max(0, Math.min(100, aiResult.path("overallScore").asInt(0))));
        entity.setExtractedSkillsJson(aiResult.path("extractedSkills").toString());
        entity.setMissingSkillsJson(aiResult.path("missingSkills").toString());
        entity.setEducationSummary(aiResult.path("educationSummary").asText(""));
        entity.setExperienceSummary(aiResult.path("experienceSummary").asText(""));
        entity.setStrengthsJson(aiResult.path("strengths").toString());
        entity.setImprovementsJson(aiResult.path("improvements").toString());
        entity.setAtsFeedback(aiResult.path("atsFeedback").asText(""));
        entity = resumeRepo.save(entity);

        logActivity(user, "RESUME", "Analyzed " + resolvedFileName, "Score " + entity.getOverallScore() + "/100 for " + resolvedRole);
        return Map.of("analysis", toResumeMap(entity));
    }

    public List<Map<String, Object>> listResumes(User user) {
        return resumeRepo.findByUserIdOrderByIdDesc(user.getId()).stream().map(this::toResumeMap).toList();
    }

    @Transactional
    public void deleteResume(User user, Long id) {
        ResumeAnalysis analysis = resumeRepo.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("Resume analysis not found.", HttpStatus.NOT_FOUND, "NOT_FOUND"));
        resumeRepo.delete(analysis);
    }

    @Transactional
    public Map<String, Object> startInterview(User user, StartInterviewRequest req) {
        String role = (req.jobRole() == null || req.jobRole().isBlank()) ? user.getTargetRole() : req.jobRole().trim();
        String category = (req.category() == null || req.category().isBlank()) ? "MIXED" : req.category().toUpperCase();
        String difficulty = (req.difficulty() == null || req.difficulty().isBlank()) ? "MID" : req.difficulty().toUpperCase();
        int count = req.questionCount() <= 0 ? 4 : req.questionCount();
        List<String> skills = (req.skills() == null || req.skills().isEmpty())
                ? fromJsonList(user.getSkillsJson()) : req.skills();

        JsonNode questionsNode = aiService.generateInterviewQuestions(role, category, difficulty, skills, count);

        InterviewSession session = new InterviewSession();
        session.setUser(user);
        session.setJobRole(role);
        session.setCategory(category);
        session.setDifficulty(difficulty);
        session.setSkillsFocusJson(toJson(skills));
        session = interviewRepo.save(session);

        int order = 1;
        for (JsonNode qNode : questionsNode) {
            InterviewQuestion q = new InterviewQuestion();
            q.setSession(session);
            q.setQuestionOrder(order++);
            q.setCategory("HR".equalsIgnoreCase(qNode.path("category").asText()) ? "HR" : "TECHNICAL");
            q.setQuestionText(qNode.path("questionText").asText());
            q.setExpectedPointsJson(qNode.path("expectedPoints").toString());
            session.getQuestions().add(q);
        }
        session = interviewRepo.save(session);

        logActivity(user, "INTERVIEW", "Started " + category + " interview", role + " (" + difficulty + ")");
        return Map.of("session", toInterviewMap(session));
    }

    @Transactional
    public Map<String, Object> submitInterviewAnswer(User user, Long sessionId, SubmitAnswerRequest req) {
        InterviewSession session = interviewRepo.findByIdAndUserId(sessionId, user.getId())
                .orElseThrow(() -> new ApiException("Interview session not found.", HttpStatus.NOT_FOUND, "NOT_FOUND"));
        InterviewQuestion question = questionRepo.findByIdAndSessionId(req.questionId(), sessionId)
                .orElseThrow(() -> new ApiException("Question not found.", HttpStatus.NOT_FOUND, "NOT_FOUND"));

        List<String> expectedPoints = fromJsonList(question.getExpectedPointsJson());
        JsonNode eval = aiService.evaluateInterviewAnswer(
                session.getJobRole(), question.getCategory(), question.getQuestionText(), expectedPoints, req.answer().trim()
        );

        question.setUserAnswer(req.answer().trim());
        question.setAiScore(Math.max(0, Math.min(100, eval.path("score").asInt(0))));
        question.setAiFeedback(eval.path("feedback").asText(""));
        question.setStrengthsJson(eval.path("strengths").toString());
        question.setImprovementsJson(eval.path("improvements").toString());
        question.setSuggestedAnswer(eval.path("suggestedAnswer").asText(""));
        question.setAnsweredAt(Instant.now());
        questionRepo.save(question);

        List<InterviewQuestion> all = session.getQuestions();
        List<Integer> scores = all.stream().map(InterviewQuestion::getAiScore).filter(Objects::nonNull).toList();
        if (!scores.isEmpty()) {
            session.setOverallScore((int) Math.round(scores.stream().mapToInt(Integer::intValue).average().orElse(0)));
        }
        if (scores.size() == all.size()) {
            session.setStatus("COMPLETED");
            session.setCompletedAt(Instant.now());
            logActivity(user, "INTERVIEW", "Completed " + session.getJobRole() + " interview",
                    "Final score: " + session.getOverallScore() + "/100");
        }
        interviewRepo.save(session);
        return Map.of("session", toInterviewMap(session));
    }

    public List<Map<String, Object>> listInterviews(User user) {
        return interviewRepo.findByUserIdOrderByIdDesc(user.getId()).stream().map(this::toInterviewMap).toList();
    }

    @Transactional
    public void deleteInterview(User user, Long sessionId) {
        InterviewSession session = interviewRepo.findByIdAndUserId(sessionId, user.getId())
                .orElseThrow(() -> new ApiException("Interview session not found.", HttpStatus.NOT_FOUND, "NOT_FOUND"));
        interviewRepo.delete(session);
    }

    @Transactional
    public Map<String, Object> generateCareerRoadmap(User user, CareerRecommendRequest req) {
        String goal = (req.careerGoal() == null || req.careerGoal().isBlank())
                ? user.getTargetRole() : req.careerGoal().trim();
        List<String> skills = (req.skills() == null || req.skills().isEmpty())
                ? fromJsonList(user.getSkillsJson()) : req.skills();

        List<ResumeAnalysis> resumes = resumeRepo.findByUserIdOrderByIdDesc(user.getId());
        String resumeContext = resumes.isEmpty() ? null :
                "Latest resume scored " + resumes.get(0).getOverallScore() + "/100 for " + resumes.get(0).getTargetRole();

        JsonNode aiResult = aiService.generateCareerRoadmap(skills, user.getExperienceYears(), user.getEducation(), goal, resumeContext);

        CareerRecommendation rec = new CareerRecommendation();
        rec.setUser(user);
        rec.setCurrentSkillsJson(toJson(skills));
        rec.setCareerGoal(goal);
        rec.setSummary(aiResult.path("summary").asText(""));
        rec.setRecommendedRolesJson(aiResult.path("recommendedRoles").toString());
        rec.setSkillGapsJson(aiResult.path("skillGaps").toString());
        rec.setTechnologiesToLearnJson(aiResult.path("technologiesToLearn").toString());
        rec.setLearningRoadmapJson(aiResult.path("learningRoadmap").toString());
        rec = careerRepo.save(rec);

        logActivity(user, "CAREER", "Generated career roadmap", "Goal: " + goal);
        return Map.of("recommendation", toCareerMap(rec));
    }

    public List<Map<String, Object>> listCareers(User user) {
        return careerRepo.findByUserIdOrderByIdDesc(user.getId()).stream().map(this::toCareerMap).toList();
    }

    @Transactional
    public void deleteCareer(User user, Long id) {
        CareerRecommendation rec = careerRepo.findByIdAndUserId(id, user.getId())
                .orElseThrow(() -> new ApiException("Career recommendation not found.", HttpStatus.NOT_FOUND, "NOT_FOUND"));
        careerRepo.delete(rec);
    }

    public Map<String, Object> toUserMap(User u) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.getId());
        map.put("fullName", u.getFullName());
        map.put("email", u.getEmail());
        map.put("headline", u.getHeadline());
        map.put("targetRole", u.getTargetRole());
        map.put("experienceYears", u.getExperienceYears());
        map.put("skills", fromJsonList(u.getSkillsJson()));
        map.put("education", u.getEducation());
        map.put("bio", u.getBio());
        map.put("createdAt", u.getCreatedAt().toString());
        map.put("updatedAt", u.getUpdatedAt().toString());
        return map;
    }

    private Map<String, Object> toResumeMap(ResumeAnalysis r) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", r.getId());
        map.put("fileName", r.getFileName());
        map.put("targetRole", r.getTargetRole());
        map.put("extractedText", r.getExtractedText());
        map.put("overallScore", r.getOverallScore());
        map.put("extractedSkills", fromJsonList(r.getExtractedSkillsJson()));
        map.put("missingSkills", fromJsonList(r.getMissingSkillsJson()));
        map.put("educationSummary", r.getEducationSummary());
        map.put("experienceSummary", r.getExperienceSummary());
        map.put("strengths", fromJsonList(r.getStrengthsJson()));
        map.put("improvements", fromJsonList(r.getImprovementsJson()));
        map.put("atsFeedback", r.getAtsFeedback());
        map.put("createdAt", r.getCreatedAt().toString());
        return map;
    }

    private Map<String, Object> toInterviewMap(InterviewSession s) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", s.getId());
        map.put("jobRole", s.getJobRole());
        map.put("category", s.getCategory());
        map.put("difficulty", s.getDifficulty());
        map.put("skillsFocus", fromJsonList(s.getSkillsFocusJson()));
        map.put("overallScore", s.getOverallScore());
        map.put("status", s.getStatus());
        map.put("createdAt", s.getCreatedAt().toString());
        map.put("completedAt", s.getCompletedAt() == null ? null : s.getCompletedAt().toString());
        map.put("questions", s.getQuestions().stream().map(q -> {
            Map<String, Object> qm = new LinkedHashMap<>();
            qm.put("id", q.getId());
            qm.put("sessionId", s.getId());
            qm.put("questionOrder", q.getQuestionOrder());
            qm.put("category", q.getCategory());
            qm.put("questionText", q.getQuestionText());
            qm.put("expectedPoints", fromJsonList(q.getExpectedPointsJson()));
            qm.put("userAnswer", q.getUserAnswer());
            qm.put("aiScore", q.getAiScore());
            qm.put("aiFeedback", q.getAiFeedback());
            qm.put("strengths", fromJsonList(q.getStrengthsJson()));
            qm.put("improvements", fromJsonList(q.getImprovementsJson()));
            qm.put("suggestedAnswer", q.getSuggestedAnswer());
            qm.put("answeredAt", q.getAnsweredAt() == null ? null : q.getAnsweredAt().toString());
            return qm;
        }).toList());
        return map;
    }

    private Map<String, Object> toCareerMap(CareerRecommendation c) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", c.getId());
        map.put("currentSkills", fromJsonList(c.getCurrentSkillsJson()));
        map.put("careerGoal", c.getCareerGoal());
        map.put("summary", c.getSummary());
        map.put("recommendedRoles", fromJsonAny(c.getRecommendedRolesJson()));
        map.put("skillGaps", fromJsonAny(c.getSkillGapsJson()));
        map.put("technologiesToLearn", fromJsonAny(c.getTechnologiesToLearnJson()));
        map.put("learningRoadmap", fromJsonAny(c.getLearningRoadmapJson()));
        map.put("createdAt", c.getCreatedAt().toString());
        return map;
    }

    private Map<String, Object> toActivityMap(ActivityLog log) {
        return Map.of(
                "id", log.getId(),
                "activityType", log.getActivityType(),
                "title", log.getTitle(),
                "detail", log.getDetail(),
                "createdAt", log.getCreatedAt().toString()
        );
    }

    private void logActivity(User user, String type, String title, String detail) {
        ActivityLog log = new ActivityLog();
        log.setUser(user);
        log.setActivityType(type);
        log.setTitle(title);
        log.setDetail(detail);
        activityRepo.save(log);
    }

    private String toJson(Object obj) {
        try {
            return mapper.writeValueAsString(obj);
        } catch (Exception e) {
            return "[]";
        }
    }

    private List<String> fromJsonList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return mapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private Object fromJsonAny(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return mapper.readValue(json, Object.class);
        } catch (Exception e) {
            return List.of();
        }
    }
}
