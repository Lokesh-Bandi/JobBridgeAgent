package com.jobbridge.agent.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import org.springframework.web.reactive.function.client.WebClientResponseException;

import java.util.List;
import java.util.Map;

/**
 * OpenAI-compatible LLM integration, abstracted behind this service.
 * Configure base URL and API key for OpenAI, Azure OpenAI, or any compatible endpoint.
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class LlmService {

    private final WebClient.Builder webClientBuilder;
    private final ObjectMapper objectMapper;

    @Value("${app.llm.base-url:https://api.openai.com}")
    private String baseUrl;

    @Value("${app.llm.api-key:}")
    private String apiKey;

    @Value("${app.llm.model:gpt-4o-mini}")
    private String model;

    private static final String CHAT_PATH = "/v1/chat/completions";

    /**
     * Sends a single user message and returns the assistant's text reply.
     * Returns null if the call fails (caller can fall back to rule-based logic).
     */
    public String chat(String userMessage) {
        if (baseUrl == null || baseUrl.isBlank()) {
            log.warn("LLM base URL not set");
            return null;
        }
        WebClient client = webClientBuilder
                .baseUrl(baseUrl)
                .defaultHeader("Content-Type", MediaType.APPLICATION_JSON_VALUE)
                .defaultHeader("Authorization", "Bearer " + (apiKey != null ? apiKey : ""))
                .build();

        Map<String, Object> body = Map.of(
                "model", model != null ? model : "gpt-4o-mini",
                "messages", List.of(
                        Map.of("role", "user", "content", userMessage)
                ),
                "max_tokens", 1024,
                "temperature", 0.3
        );

        try {
            String json = client.post()
                    .uri(CHAT_PATH)
                    .bodyValue(body)
                    .retrieve()
                    .bodyToMono(String.class)
                    .block();
            if (json == null) return null;
            JsonNode root = objectMapper.readTree(json);
            JsonNode choices = root.path("choices");
            if (choices.isArray() && choices.size() > 0) {
                String content = choices.get(0).path("message").path("content").asText(null);
                return content != null ? content.trim() : null;
            }
        } catch (WebClientResponseException e) {
            log.warn("LLM request failed: {} {}", e.getStatusCode(), e.getResponseBodyAsString());
        } catch (Exception e) {
            log.warn("LLM request error", e);
        }
        return null;
    }
}
