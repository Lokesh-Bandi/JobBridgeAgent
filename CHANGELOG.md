# Changelog

## v1.0.0 - Initial Release

### Features
- Chrome Extension (Manifest v3) with LinkedIn and careers page support
- Backend role classification (Backend vs Full-Stack)
- AI-powered message generation with rule-based fallback
- LinkedIn people search URL builder with optional location
- Manual input fallback when extraction fails

### Improvements (Latest)
- **Enhanced LinkedIn extraction**: Added 10+ additional selectors for better compatibility
- **Aggressive fallback**: Searches all divs for job description content
- **Manual input option**: If extraction fails, users can paste job details manually
- **Better error messages**: Console logging for debugging extraction issues
- **Page title fallback**: Extracts title/company from browser tab title if DOM selectors fail
- **500ms delay**: Waits for LinkedIn's dynamic content to load before extraction
- **Fixed LinkedIn people search**: Now uses keywords with boolean operators (title OR title) AND company instead of currentCompany filter (which requires company URN/ID)
- **Clean role names**: Automatically removes trailing "(Backend)" or "(Full-Stack)" from role titles to avoid duplication with category badge
- **Clearer placeholder instructions**: Added helper note explaining that {Name} should be replaced with actual person's name
- **Better error handling**: Now catches "Extension context invalidated" error and shows clear message to refresh the page
