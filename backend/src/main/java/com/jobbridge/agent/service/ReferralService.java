package com.jobbridge.agent.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.jobbridge.agent.api.ReferralRequest;
import com.jobbridge.agent.api.ReferralResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

/**
 * Orchestrates extraction (from request), role classification (LLM or rule-based),
 * message generation, and LinkedIn URL building. Returns the full API response.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class ReferralService {

    private final LlmService llmService;
    private final RoleClassifier roleClassifier;
    private final MessageGenerator messageGenerator;
    private final LinkedInUrlBuilder linkedInUrlBuilder;
    private final ObjectMapper objectMapper;

    /** Internal AI prompt: classify role and generate referral message. See REFERRAL_AI_PROMPT.md for full text. */
    private static final String REFERRAL_PROMPT_TEMPLATE = """
        You are a referral message assistant. Given job details, do exactly two things.

        RULES:
        1) CLASSIFY the role as exactly one of: "Backend" or "Full-Stack".
           - Backend: JD emphasizes APIs, microservices, databases, distributed systems, Java/Spring Boot, backend ownership.
           - Full-Stack: JD includes React/Angular/Vue, UI/UX, or frontend + backend responsibilities.

        2) GENERATE a short referral message (one paragraph) that:
           - Starts with "Hi {Name}," and mentions the role and company.
           - For Backend: say it aligns with experience building scalable backend systems using Java & Spring Boot; ask for referral or guidance.
           - For Full-Stack: say background includes backend-heavy development with Java & Spring Boot and collaboration on frontend; ask for referral or guidance.
           - Keep the tone professional and concise. Do not include any text before or after the message.

        Respond with a single JSON object only, no markdown, no explanation:
        {"category":"Backend or Full-Stack","referralMessage":"Hi {Name}, ..."}

        Job title: %s
        Company: %s

        Job description (excerpt):
        %s
        """;

    public ReferralResponse generate(ReferralRequest request) {
        String company = normalize(request.getCompany());
        String role = cleanRoleName(normalize(request.getJobTitle()));
        String jobDescription = request.getJobDescription() != null ? request.getJobDescription() : "";
        // Truncate for LLM to avoid token limits
        String excerpt = jobDescription.length() > 4000 ? jobDescription.substring(0, 4000) + "..." : jobDescription;

        String category = "Backend";
        String referralMessage = null;

        String prompt = REFERRAL_PROMPT_TEMPLATE.formatted(role, company, excerpt);
        String llmResponse = llmService.chat(prompt);
        if (llmResponse != null && !llmResponse.isBlank()) {
            ParsedLlm parsed = parseLlmResponse(llmResponse);
            if (parsed != null) {
                category = parsed.category;
                referralMessage = parsed.referralMessage;
            }
        }

        if (referralMessage == null || referralMessage.isBlank()) {
            category = roleClassifier.classify(jobDescription);
            referralMessage = messageGenerator.generate(category, company, role);
        } else {
            // Ensure category is one of our two values
            if (!"Full-Stack".equalsIgnoreCase(category)) {
                category = "Backend";
            } else {
                category = "Full-Stack";
            }
        }

        String linkedinSearchUrl = linkedInUrlBuilder.buildSearchUrl(company, null);

        return ReferralResponse.builder()
                .company(company)
                .role(role)
                .category(category)
                .referralMessage(referralMessage)
                .linkedinSearchUrl(linkedinSearchUrl)
                .build();
    }

    private static String normalize(String s) {
        if (s == null) return "";
        return s.trim();
    }

    /**
     * Clean role name: remove trailing category indicators in parentheses like "(Backend)", "(Full-Stack)".
     * This prevents duplication since category is shown separately.
     */
    private static String cleanRoleName(String role) {
        if (role == null || role.isBlank()) return role;
        // Remove trailing (Backend), (Full-Stack), (Fullstack), (Full Stack) etc.
        return role.replaceAll("\\s*\\((?:Backend|Full[- ]?Stack|Fullstack)\\)\\s*$", "").trim();
    }

    /** Parse LLM JSON response; returns null if invalid. */
    private ParsedLlm parseLlmResponse(String raw) {
        String json = raw.trim();
        // Strip markdown code block if present
        if (json.startsWith("```")) {
            int start = json.indexOf("\n") + 1;
            int end = json.lastIndexOf("```");
            if (end > start) json = json.substring(start, end).trim();
        }
        try {
            JsonNode node = objectMapper.readTree(json);
            String category = node.path("category").asText(null);
            String referralMessage = node.path("referralMessage").asText(null);
            if (category == null || category.isBlank() || referralMessage == null || referralMessage.isBlank()) {
                return null;
            }
            if (!"Backend".equalsIgnoreCase(category) && !"Full-Stack".equalsIgnoreCase(category)) {
                category = "Backend";
            }
            return new ParsedLlm(category, referralMessage);
        } catch (Exception e) {
            log.debug("Could not parse LLM response as JSON", e);
            return null;
        }
    }

    private record ParsedLlm(String category, String referralMessage) {}
}
