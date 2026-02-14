package com.jobbridge.agent.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

/**
 * Builds LinkedIn people search URL with company and engineer titles.
 * Optional location can be configured (e.g. India); extension may override via its own settings.
 */
@Component
public class LinkedInUrlBuilder {

    private static final String BASE = "https://www.linkedin.com/search/results/people/";
    private static final String[] TITLES = {
            "Software Engineer",
            "Backend Engineer",
            "Senior Software Engineer",
            "Staff Engineer"
    };

    @Value("${app.linkedin.default-location:}")
    private String defaultLocation;

    /**
     * Builds URL for "Find people at {Company}" with optional location.
     * Note: LinkedIn's currentCompany filter requires company URN/ID, not name.
     * So we include company and location in keywords for better matching.
     */
    public String buildSearchUrl(String company, String locationOverride) {
        String location = (locationOverride != null && !locationOverride.isBlank()) ? locationOverride : defaultLocation;
        
        // Build keywords: (title1 OR title2 OR ...) AND Company AND Location
        StringBuilder keywords = new StringBuilder("(");
        keywords.append(String.join(" OR ", TITLES));
        keywords.append(")");
        
        if (company != null && !company.isBlank()) {
            keywords.append(" AND ").append(company);
        }
        
        if (location != null && !location.isBlank()) {
            keywords.append(" AND ").append(location);
        }
        
        String encodedKeywords = URLEncoder.encode(keywords.toString(), StandardCharsets.UTF_8);
        String url = BASE + "?keywords=" + encodedKeywords + "&origin=SWITCH_SEARCH_VERTICAL";
        return url;
    }
}
