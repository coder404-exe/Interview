# InterviewAI — API Specification

## 1. API Conventions

- **Base URL:** All RESTful endpoints are served under `/api/v1/`
- **Format:** JSON request and response bodies
- **Validation:** Pydantic v2 for all schemas. Invalid requests return 422 Unprocessable Entity.
- **Authentication:** JWT Bearer tokens in the `Authorization` header (`Bearer <token>`).
- **Error Format:** Consistent JSON structure for errors:
  ```json
  {
    "detail": "Human readable message",
    "code": "ERROR_CODE"
  }
  ```
- **Pagination:** Uses query parameters `?page=1&page_size=20`
- **HTTP Status Codes:** 
  - 200 OK
  - 201 Created
  - 400 Bad Request
  - 401 Unauthorized
  - 403 Forbidden
  - 404 Not Found
  - 422 Unprocessable Entity
  - 500 Internal Server Error

## 2. API Groups & Endpoints

### Auth `/api/v1/auth/`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Register a new user |
| POST | `/login` | Authenticate and return JWT access/refresh tokens |
| POST | `/refresh` | Get a new access token using a refresh token |
| GET | `/me` | Get current authenticated user details |

### Profile `/api/v1/profile/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Get current student profile |
| PUT | `/` | Update student profile (college, branch, target roles, etc.) |

### Resume `/api/v1/resume/`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/upload` | Upload resume PDF/DOCX |
| GET | `/{id}/status` | Check parsing status of a resume |
| GET | `/{id}/parsed` | Get the NLP-extracted data from the resume |
| POST | `/{id}/confirm` | Confirm/edit extracted skills and finalize profile import |

### Skills `/api/v1/skills/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/taxonomy` | Get full skill hierarchy |
| GET | `/state` | Get current student skill proficiency scores and confidence |
| GET | `/state/{skill_id}/history` | Get historical trend of a specific skill |

### Companies & Roles `/api/v1/companies/`, `/api/v1/roles/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/companies` | Search and list companies |
| GET | `/companies/{id}` | Get company details |
| GET | `/companies/{id}/requirements` | Get ML-backed skill requirements for a company |
| GET | `/roles` | Search and list roles |

### Assessments `/api/v1/assessments/`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/start` | Start a new initial assessment |
| GET | `/{id}/next-question` | Get the next adaptive question |
| POST | `/{id}/submit` | Submit answer for the current question |
| POST | `/{id}/complete` | Finish assessment |
| GET | `/{id}/results` | Get assessment results and skill calibration |

### Interviews `/api/v1/interviews/`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/start` | Start a new adaptive interview |
| GET | `/{id}/next-question` | Get next interview question |
| POST | `/{id}/submit` | Submit answer (text or audio URL) |
| POST | `/{id}/complete` | Finish interview |
| GET | `/{id}/results` | Get interview evaluation and analytics |
| GET | `/history` | Get past interviews |

### Coding `/api/v1/coding/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/problems` | Search coding problems |
| GET | `/problems/{id}` | Get coding problem details (statement, constraints) |
| POST | `/problems/{id}/submit` | Submit code for sandboxed execution |
| GET | `/submissions/{id}` | Get execution results, test cases, and performance |

### Recommendation & Roadmap `/api/v1/roadmap/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Get current personalized roadmap |
| POST | `/regenerate` | Force regeneration of roadmap based on latest skill gaps |
| POST | `/recommendations/{id}/start` | Mark a recommended activity as started |
| POST | `/recommendations/{id}/complete` | Mark activity as completed |

### Readiness `/api/v1/readiness/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Get Placement Readiness Index and dimension breakdown |
| GET | `/history` | Get historical trend of readiness scores |

### Coach `/api/v1/coach/`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/chat` | Send message to AI Coach (returns grounded advice) |
| GET | `/history` | Get previous chat history |

### Analytics `/api/v1/analytics/`
| Method | Endpoint | Description |
|---|---|---|
| GET | `/performance` | Get aggregate performance metrics across all activities |
| GET | `/gaps` | Get skill gaps relative to target company |
