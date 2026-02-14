# Internal AI Prompt – Referral Message Generation

This document describes the prompt sent to the LLM (OpenAI-compatible) by the backend when generating referral messages.

## Purpose

- **Classify** the role as either **Backend** or **Full-Stack** based on the job description.
- **Generate** a single paragraph referral message suitable for LinkedIn, with `{Name}` as placeholder.

## Full Prompt Template

The backend builds the following prompt (with placeholders filled from the request):

```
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

Job title: {jobTitle}
Company: {company}

Job description (excerpt):
{jobDescriptionExcerpt}
```

## Expected LLM Response Format

The backend expects a single JSON object:

```json
{
  "category": "Backend",
  "referralMessage": "Hi {Name}, I came across the Backend Software Engineer opening at Stripe and it aligns well with my experience building scalable backend systems using Java & Spring Boot. If you're comfortable, I'd truly appreciate a referral or any guidance on the application process."
}
```

- **category**: Must be exactly `"Backend"` or `"Full-Stack"`.
- **referralMessage**: One paragraph, starting with `Hi {Name},` and containing role + company + ask.

## Fallback When LLM Is Unavailable

If the LLM call fails or returns invalid JSON:

- **Classification**: Rule-based keyword matching (e.g. React/Angular/Vue → Full-Stack; APIs/microservices/Java/Spring Boot → Backend).
- **Message**: Template-based message from `MessageGenerator` (see `MessageGenerator.java`) using the same wording as in the specification.
