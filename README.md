# JobBridge – Referral Message Generator & Find People

Production-ready Chrome Extension + Spring Boot backend that:

- Reads job descriptions from **LinkedIn** or **company career pages**
- Extracts **company** and **role**, classifies as **Backend** or **Full-Stack**
- Generates a **ready-to-send LinkedIn referral message**
- Opens **LinkedIn people search** with pre-filled filters (company + engineer titles, optional location)

---

## Project structure

```
JobBridgeAgent/
├── chrome-extension/          # Manifest v3 extension
│   ├── manifest.json
│   ├── content.js             # Injects button, extracts data, calls API, shows result
│   ├── content.css
│   ├── popup.html / popup.js / popup.css
│   ├── options.html / options.js / options.css
│   └── icons/
├── backend/                   # Spring Boot (Java 17)
│   ├── pom.xml
│   ├── src/main/java/com/jobbridge/agent/
│   │   ├── controller/ReferralController.java
│   │   ├── service/ReferralService.java, LlmService.java, RoleClassifier.java,
│   │   │         MessageGenerator.java, LinkedInUrlBuilder.java
│   │   ├── api/ReferralRequest.java, ReferralResponse.java
│   │   └── config/WebConfig.java
│   ├── src/main/resources/application.yml
│   └── docs/REFERRAL_AI_PROMPT.md
└── README.md
```

---

## Local setup

### 1. Backend (Spring Boot)

**Requirements:** Java 17, Maven (or use included wrapper).

```bash
cd backend
./mvnw spring-boot:run
```

Or with Maven installed:

```bash
cd backend
mvn spring-boot:run
```

Server runs at **http://localhost:8080**.

**Optional – LLM (OpenAI-compatible):**

- Without an API key, the backend uses **rule-based classification** and **template messages** (still works).
- To use the AI:
  - Set `OPENAI_API_KEY` (and optionally `OPENAI_API_BASE`, `OPENAI_MODEL`).
  - Or in `application.yml`: `app.llm.api-key`, `app.llm.base-url`, `app.llm.model`.

**Optional – LinkedIn search location (e.g. India):**

- Extension **Options** page lets you set a location (e.g. "India"); that is used when building the “Find people” URL.
- Backend can also set a default: `app.linkedin.default-location` or env `LINKEDIN_DEFAULT_LOCATION`.

### 2. Chrome Extension

1. Open Chrome → **Extensions** → **Manage Extensions** → **Developer mode** ON.
2. Click **Load unpacked** and select the `chrome-extension` folder inside `JobBridgeAgent`.
3. **Icons:** The manifest expects `icons/icon16.png`, `icon48.png`, `icon128.png`. Placeholder PNGs are included; replace with your own if desired.
4. **Options (optional):** Click the extension icon → **Extension settings**. Set:
   - **Backend API base URL:** e.g. `http://localhost:8080` (default).
   - **LinkedIn search location:** e.g. `India`, or leave blank.

### 3. Usage

1. **Log into LinkedIn** (extension needs you to be logged in to access job details).
2. Open a **LinkedIn job page** or a **company career/job page**.
   - For LinkedIn: Use URLs like `https://www.linkedin.com/jobs/view/JOBID` or click a job from `/jobs/`
   - Make sure you can see the full job title, company, and description
3. Click the **Generate Referral Message** button (injected at bottom-right).
4. Wait for the result: **role category**, **referral message**, and **Copy** / **Find people at {Company}**.
5. **Copy message** to clipboard; **Find people at {Company}** opens LinkedIn search with:
   - Engineer titles: Software Engineer, Backend Engineer, Senior Software Engineer, Staff Engineer
   - Company name in keywords (searches profiles mentioning the company)
   - Optional location from settings (e.g., India)
   - You can refine the LinkedIn filters manually once the search opens

**If extraction fails:** The error panel will show **manual input fields** where you can paste the job title, company name, and description yourself.

### 4. Understanding the Generated Message

The referral message includes:
- **`{Name}`** in curly braces - This is a **placeholder**. Replace it with the actual person's first name when sending (e.g., "Hi Priya," or "Hi Rahul,")
- **Role and company** - Automatically filled from the job posting
- **Category badge** - Shows "Backend Engineer" or "Full-Stack Engineer" (for your reference, not in the message)

**Example usage:**
```
Generated: "Hi {Name}, I came across the Backend Engineer opening at Google..."
When sending to Priya: "Hi Priya, I came across the Backend Engineer opening at Google..."
When sending to Rahul: "Hi Rahul, I came across the Backend Engineer opening at Google..."
```

---

## API contract

**POST** `/api/referral/generate`  
**Request:**

```json
{
  "jobTitle": "...",
  "company": "...",
  "jobDescription": "..."
}
```

**Response:**

```json
{
  "company": "Stripe",
  "role": "Backend Software Engineer",
  "category": "Backend",
  "referralMessage": "Hi {Name}, I came across the Backend Software Engineer opening at Stripe...",
  "linkedinSearchUrl": "https://www.linkedin.com/search/results/people/?..."
}
```

---

## Tech stack

- **Frontend:** Chrome Extension (Manifest v3), vanilla JS, HTML/CSS.
- **Backend:** Java 17, Spring Boot, REST, WebFlux (LLM client), OpenAI-compatible API abstracted in `LlmService`.

---

---

## Non-functional notes

- **Modular:** Controller → Service → LlmService / RoleClassifier / MessageGenerator / LinkedInUrlBuilder.
- **Fallback:** If LLM is missing or fails, rule-based classification and template messages are used.
- **CORS:** Configured for `localhost` and `chrome-extension://` origins.

---

## Troubleshooting

### "Extension context invalidated" Error

**Cause:** You reloaded the extension but didn't refresh the web page.

**Fix:** Press **F5** or **Ctrl+R** to refresh the page, then try again.

### Can't Extract Job Details

- Make sure you're logged into LinkedIn
- Use direct job URLs: `https://www.linkedin.com/jobs/view/JOBID`
- Wait for the page to fully load before clicking "Generate"
- Use the **manual input** option if extraction fails

### Backend Connection Error

- Ensure the backend is running: `mvn spring-boot:run` in the `backend/` folder
- Check the API URL in extension settings (default: `http://localhost:8080`)
- Verify CORS is enabled (already configured in `WebConfig.java`)
