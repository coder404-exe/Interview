# Security Specification (InterviewAI)

This document outlines the practical security specifications for the InterviewAI MVP, balancing robust protection for sensitive student data with the constraints of a solo-developer architecture.

## 1. Authentication
- **Password Hashing:** Use `bcrypt` (via `passlib`) with a high work factor. Plaintext passwords must never be logged or stored.
- **Sessions/JWT:** Stateless authentication using JSON Web Tokens (JWT).
  - Access tokens should have a short lifespan (e.g., 15-30 minutes).
  - Refresh tokens should have a longer lifespan, stored securely (HttpOnly cookies if possible, or secure local storage).
- **Token Handling:** Validate token signatures and expiration on every protected API route.
- **Password Reset:** Implement secure password reset via email links containing short-lived, cryptographically secure single-use tokens.

## 2. Authorization
- **Student Access Isolation:** Strict resource ownership checks. A student (`user_id`) can only access, modify, or delete profiles, resumes, and assessment results that belong to them. This must be enforced at the API controller level.
- **Future Role-Based Access Control (RBAC):** Build the `User` table with a `role` enum (e.g., `student`, `admin`) to easily support future administrator dashboards without schema migrations.

## 3. API Security
- **Input Validation:** Use Pydantic v2 schemas to strictly validate all incoming request bodies, query parameters, and path variables. Reject unexpected fields.
- **Rate Limiting:** Apply rate limiting (e.g., via Redis) to prevent brute-force attacks, particularly on `/login`, `/register`, and `/resume/upload` endpoints.
- **Request Size Limits:** Enforce strict payload size limits at the web server/reverse proxy level to prevent denial-of-service (DoS) attacks.
- **Secure Error Responses:** Catch exceptions globally. Return generic, safe error messages to the client (e.g., "Internal Server Error") while logging the actual stack trace securely on the server. Never leak database schemas or stack traces.
- **CORS:** Configure Cross-Origin Resource Sharing (CORS) to explicitly allow only the production frontend URL. Avoid wildcard `*` origins.
- **API Authentication:** Protect all non-public routes using a FastAPI dependency that verifies the JWT Bearer token.

## 4. File Security
Resumes, audio recordings, and potentially video uploads present significant security risks.
- **File Type Validation:** Validate MIME types and magic numbers. Accept only `application/pdf` and `application/vnd.openxmlformats-officedocument.wordprocessingml.document` for resumes.
- **Size Limits:** Hard limits (e.g., 5MB for resumes, 20MB for audio).
- **Safe Filenames:** Never use user-provided filenames on the filesystem or object storage. Generate random UUIDs for storage keys to prevent path traversal attacks.
- **Malware Scanning Strategy:** For the MVP, rely on strict type/size limits and isolated storage. As the platform scales, integrate a cloud-based virus scanning API (like ClamAV) via async workers before files are processed.
- **Isolated Storage:** Store all user uploads in isolated object storage (MinIO/S3), NOT on the web server's local disk or inside the PostgreSQL database.
- **Access Control:** Do not make the object storage bucket public. Serve files via short-lived presigned URLs or stream them through authenticated API endpoints.

## 5. Database Security
- **Parameterized Queries:** Use SQLAlchemy 2.0 ORM or strictly parameterized queries to prevent SQL injection.
- **Least Privilege:** The database user connecting from the API should only have permissions necessary for CRUD operations on application tables, not schema modification (DDL) permissions.
- **Encrypted Connections:** Enforce SSL/TLS connections between the API server and the PostgreSQL database.
- **Backups:** Implement automated daily backups of the PostgreSQL database, stored securely off-site.
- **Sensitive-Field Protection:** Ensure fields like `password_hash` are never included in API responses (e.g., exclude them in Pydantic response models).

## 6. Secrets Management
- **Rule:** NEVER store API keys, passwords, database URLs, JWT secret keys, or cloud credentials in source control.
- **Environment Variables:** Use a `.env` file (loaded via `pydantic-settings`) for all configuration.
- Add `.env` to `.gitignore`. Provide a `.env.example` file with dummy values for developer onboarding.

## 7. Privacy
InterviewAI processes potentially sensitive data including resumes, education history, interview recordings, voice, and performance data.
- **Consent:** Require explicit consent via checkboxes during registration or before assessment initiation.
- **Retention:** Define policies to purge raw audio/video files immediately after text transcription and feature extraction are complete.
- **Deletion:** Implement a "Delete Account" feature that performs a cascading hard-delete of the user's PII, resumes, and non-anonymized interaction data.
- **Access & Export:** Provide endpoints allowing students to view all their stored data and request an export (e.g., JSON format) for GDPR/CCPA compliance.

## 8. AI/ML Security
- **Prompt Injection:** Sanitize inputs before passing them to LLMs for natural language generation. Use strict system prompts that constrain the LLM's behavior.
- **Data Leakage:** Ensure training datasets (derived from production data) are completely anonymized to prevent models from memorizing and leaking PII.
- **Model Abuse:** Rate limit inference endpoints to prevent users from scraping or reverse-engineering custom models.
- **Malicious Uploads:** PDF parsing libraries can have vulnerabilities. Run extraction logic in isolated, ephemeral containers (e.g., Celery workers) to limit blast radius if a maliciously crafted PDF exploits the parser.
- **Unauthorized Access:** Protect model registries and MinIO buckets containing serialized models from public access.

## 9. Logging
- **Sanitization:** Ensure logging frameworks do not inadvertently log `password`, `token`, `Authorization` headers, API keys, or raw PII (like Social Security Numbers found in resumes).
- **Audit Trails:** Log critical security events (logins, password changes, account deletions) with timestamps and IP addresses (where legal/appropriate).

## 10. Production Security
- **HTTPS:** Enforce HTTPS strictly for all API and frontend traffic. Terminate SSL at a reverse proxy (e.g., Nginx or Traefik).
- **Secure Headers:** Use standard security headers (Content-Security-Policy, HSTS, X-Frame-Options) via middleware.
- **Dependency Scanning:** Use tools (like GitHub Dependabot or `pip-audit`) to automatically monitor and update libraries with known vulnerabilities.
- **Monitoring:** Set up basic uptime and error rate monitoring (e.g., Sentry) to detect attacks or failures early.
- **Incident Response:** Maintain a basic playbook for handling compromised credentials or data breaches.
