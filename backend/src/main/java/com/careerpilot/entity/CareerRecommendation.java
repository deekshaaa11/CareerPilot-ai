package com.careerpilot.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "career_recommendations")
public class CareerRecommendation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(name = "current_skills_json", nullable = false, columnDefinition = "TEXT")
    private String currentSkillsJson;

    @Column(name = "career_goal", nullable = false, length = 200)
    private String careerGoal;

    @Lob
    @Column(name = "recommended_roles_json", nullable = false, columnDefinition = "LONGTEXT")
    private String recommendedRolesJson;

    @Lob
    @Column(name = "skill_gaps_json", nullable = false, columnDefinition = "LONGTEXT")
    private String skillGapsJson;

    @Lob
    @Column(name = "technologies_to_learn_json", nullable = false, columnDefinition = "LONGTEXT")
    private String technologiesToLearnJson;

    @Lob
    @Column(name = "learning_roadmap_json", nullable = false, columnDefinition = "LONGTEXT")
    private String learningRoadmapJson;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getCurrentSkillsJson() { return currentSkillsJson; }
    public void setCurrentSkillsJson(String currentSkillsJson) { this.currentSkillsJson = currentSkillsJson; }
    public String getCareerGoal() { return careerGoal; }
    public void setCareerGoal(String careerGoal) { this.careerGoal = careerGoal; }
    public String getRecommendedRolesJson() { return recommendedRolesJson; }
    public void setRecommendedRolesJson(String recommendedRolesJson) { this.recommendedRolesJson = recommendedRolesJson; }
    public String getSkillGapsJson() { return skillGapsJson; }
    public void setSkillGapsJson(String skillGapsJson) { this.skillGapsJson = skillGapsJson; }
    public String getTechnologiesToLearnJson() { return technologiesToLearnJson; }
    public void setTechnologiesToLearnJson(String technologiesToLearnJson) { this.technologiesToLearnJson = technologiesToLearnJson; }
    public String getLearningRoadmapJson() { return learningRoadmapJson; }
    public void setLearningRoadmapJson(String learningRoadmapJson) { this.learningRoadmapJson = learningRoadmapJson; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public Instant getCreatedAt() { return createdAt; }
}
