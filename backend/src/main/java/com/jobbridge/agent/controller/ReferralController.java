package com.jobbridge.agent.controller;

import com.jobbridge.agent.api.ReferralRequest;
import com.jobbridge.agent.api.ReferralResponse;
import com.jobbridge.agent.service.ReferralService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * REST endpoint for the Chrome extension: accepts job details and returns
 * classified role, generated referral message, and LinkedIn search URL.
 */
@RestController
@RequestMapping("/api/referral")
@RequiredArgsConstructor
public class ReferralController {

    private final ReferralService referralService;

    @PostMapping(value = "/generate", consumes = MediaType.APPLICATION_JSON_VALUE, produces = MediaType.APPLICATION_JSON_VALUE)
    public ReferralResponse generate(@Valid @RequestBody ReferralRequest request) {
        return referralService.generate(request);
    }
}
