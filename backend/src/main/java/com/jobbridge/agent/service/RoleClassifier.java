package com.jobbridge.agent.service;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.regex.Pattern;

/**
 * Rule-based role classification: Backend vs Full-Stack based on JD keywords.
 * Used when LLM is unavailable or as a fallback.
 */
@Component
@Slf4j
public class RoleClassifier {

    private static final Pattern BACKEND_INDICATORS = Pattern.compile(
            "\\b(APIs?|microservices?|database(s)?|distributed\\s+systems?|Java|Spring\\s+Boot|backend|server-side|REST|gRPC|Kafka|message\\s+queue)\\b",
            Pattern.CASE_INSENSITIVE
    );

    private static final Pattern FULLSTACK_INDICATORS = Pattern.compile(
            "\\b(React|Angular|Vue\\.?js?|UI/UX|frontend|front-end|full[- ]?stack|fullstack|user\\s+interface|wireframe|design\\s+system)\\b",
            Pattern.CASE_INSENSITIVE
    );

    /**
     * Returns "Full-Stack" if JD clearly mentions frontend/fullstack; otherwise "Backend".
     */
    public String classify(String jobDescription) {
        if (jobDescription == null || jobDescription.isBlank()) {
            return "Backend";
        }
        String text = jobDescription;
        boolean hasFullStack = FULLSTACK_INDICATORS.matcher(text).find();
        boolean hasBackend = BACKEND_INDICATORS.matcher(text).find();
        if (hasFullStack && (hasBackend || text.toLowerCase().contains("frontend") || text.toLowerCase().contains("full"))) {
            return "Full-Stack";
        }
        return "Backend";
    }
}
