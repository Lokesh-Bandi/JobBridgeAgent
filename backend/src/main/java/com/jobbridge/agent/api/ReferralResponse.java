package com.jobbridge.agent.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * API response: extracted company/role, category (Backend/Full-Stack), generated message, and LinkedIn search URL.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_EMPTY)
public class ReferralResponse {

    private String company;
    private String role;
    /** Either "Backend" or "Full-Stack" per classification rules. */
    private String category;
    /** Ready-to-send referral message with {Name} placeholder. */
    private String referralMessage;
    /** Pre-filled LinkedIn people search URL (company + engineer titles). */
    private String linkedinSearchUrl;
}
