package com.jobbridge.agent.service;

import org.springframework.stereotype.Component;

/**
 * Generates referral message from template based on role category (Backend vs Full-Stack).
 * Uses the exact templates from the specification.
 */
@Component
public class MessageGenerator {

    private static final String BACKEND_TEMPLATE =
            "Hi {Name}, I came across the {Role} opening at {Company} and it aligns well with my experience building scalable backend systems using Java & Spring Boot. If you're comfortable, I'd truly appreciate a referral or any guidance on the application process.";

    private static final String FULLSTACK_TEMPLATE =
            "Hi {Name}, I noticed the {Role} role at {Company}. My background includes backend-heavy development with Java & Spring Boot, along with collaboration on frontend features. I'd appreciate a referral or guidance if you're comfortable.";

    /**
     * Fills the appropriate template with company and role; keeps {Name} as placeholder.
     */
    public String generate(String category, String company, String role) {
        String template = "Full-Stack".equalsIgnoreCase(category) ? FULLSTACK_TEMPLATE : BACKEND_TEMPLATE;
        return template
                .replace("{Company}", nullToEmpty(company))
                .replace("{Role}", nullToEmpty(role))
                .replace("{Name}", "{Name}");
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s;
    }
}
