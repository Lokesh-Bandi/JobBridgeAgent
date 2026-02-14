package com.jobbridge.agent.api;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * API request body: job title, company, and full job description from the extension.
 * All fields are optional; service normalizes null/blank and uses rule-based or LLM when possible.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ReferralRequest {

    private String jobTitle;
    private String company;
    private String jobDescription;
}
