
const API_BASE = 'http://127.0.0.1:8000';

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;


// -------------------------------------------------
// Common backend request handler
// -------------------------------------------------

async function request(
  endpoint,
  body = null,
  timeoutMs = 120000
) {

  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  const isFormData = body instanceof FormData;

  const headers = {
    Accept: 'application/json'
  };

  if (!isFormData) {

    headers['Content-Type'] = 'application/json';

  }

  try {

    const response = await fetch(
      `${API_BASE}${endpoint}`,
      {

        method: body === null ? 'GET' : 'POST',

        headers,

        signal: controller.signal,

        ...(body !== null
          ? {
              body: isFormData
                ? body
                : JSON.stringify(body)
            }
          : {})

      }
    );

    let result;

    try {

      result = await response.json();

    } catch {

      throw new Error(
        'Backend returned an invalid response.'
      );

    }

    if (!response.ok) {

      const detail = result?.detail;

      const message =
        typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map(item => item.msg).join('; ')
            : 'Backend request failed.';

      throw new Error(message);

    }

    return result;

  } catch (error) {

    if (error.name === 'AbortError') {

      throw new Error(
        'Backend request timed out. Please retry.'
      );

    }

    if (error instanceof TypeError) {

      throw new Error(
        'Unable to connect to InterviewAI backend. ' +
        'Please ensure FastAPI is running.'
      );

    }

    throw error;

  } finally {

    clearTimeout(timeout);

  }

}


// -------------------------------------------------
// Interview input validation
// -------------------------------------------------

function validateInterview({
  interviewMode,
  company,
  role,
  consent
}) {

  if (
    !['company', 'general'].includes(interviewMode)
  ) {

    throw new Error(
      'Invalid interview mode.'
    );

  }

  if (!role?.trim()) {

    throw new Error(
      'Target role is required.'
    );

  }

  if (
    interviewMode === 'company' &&
    !company?.trim()
  ) {

    throw new Error(
      'Please select or enter a company.'
    );

  }

  if (!consent) {

    throw new Error(
      'AI processing consent is required.'
    );

  }

}


// -------------------------------------------------
// Audio filename and MIME type handling
// -------------------------------------------------

function getAudioFilename(mimeType) {

  const type = String(mimeType || '')
    .split(';')[0]
    .trim()
    .toLowerCase();

  const extensions = {

    'audio/webm': 'webm',

    'audio/ogg': 'ogg',

    'audio/mp4': 'm4a',

    'audio/x-m4a': 'm4a',

    'audio/wav': 'wav',

    'audio/x-wav': 'wav',

    'audio/mpeg': 'mp3',

    'audio/flac': 'flac',

    'audio/aac': 'aac'

  };

  const extension = extensions[type];

  if (!extension) {

    throw new Error(
      'Unsupported audio recording format.'
    );

  }

  return `interview_answer.${extension}`;

}


// -------------------------------------------------
// Backend API service
// -------------------------------------------------

export const backendService = {

  // Backend availability

  async healthCheck() {

    return request(
      '/api/health',
      null,
      10000
    );

  },


  // Prepare company-specific or general interview

  async prepareInterview({

    interviewMode = 'company',

    company = '',

    role,

    jobId = '',

    resumeText = '',

    jdText = '',

    questionCount = 5,

    consent = false

  }) {

    validateInterview({
      interviewMode,
      company,
      role,
      consent
    });

    const isCompanyMode =
      interviewMode === 'company';

    const result = await request(

      '/api/interview/prepare',

      {

        interview_mode: interviewMode,

        company: isCompanyMode
          ? company.trim()
          : '',

        role: role.trim(),

        job_id: isCompanyMode
          ? String(jobId || '')
          : '',

        resume_text: resumeText,

        jd_text: jdText,

        question_count: questionCount,

        consent_to_ai_processing: consent

      },

      240000

    );

    if (
      result?.status !== 'success' ||
      !Array.isArray(result.data?.questions) ||
      result.data.questions.length === 0
    ) {

      throw new Error(
        'Invalid interview preparation response.'
      );

    }

    return result.data;

  },


  // Live adaptive interview question generation

  async nextQuestion({

    interviewMode,

    company = '',

    role,

    duration = 10,

    remainingSeconds = duration * 60,

    conversationHistory = [],

    research = {},

    adaptiveState = {},

    consent = false

  }) {

    const mode =
      interviewMode ||
      research?.interview_mode ||
      'company';

    validateInterview({
      interviewMode: mode,
      company,
      role,
      consent
    });

    const isCompanyMode =
      mode === 'company';

    const result = await request(

      '/api/interview/next-question',

      {

        interview_mode: mode,

        company: isCompanyMode
          ? company.trim()
          : '',

        role: role.trim(),

        duration,

        remaining_seconds: Math.max(
          0,
          Math.min(
            3600,
            Math.floor(remainingSeconds)
          )
        ),

        conversation_history:
          conversationHistory,

        research: {

          ...(research || {}),

          interview_mode: mode

        },

        adaptive_state:
          adaptiveState || {},

        consent_to_ai_processing:
          consent

      },

      60000

    );

    if (
      result?.status !== 'success' ||
      !result.data ||
      typeof result.data.should_end !== 'boolean' ||
      typeof result.data.question !== 'string' ||
      (
        !result.data.should_end &&
        !result.data.question.trim()
      )
    ) {

      throw new Error(
        'Invalid adaptive interview response.'
      );

    }

    return result.data;

  },


  // -------------------------------------------------
  // Faster Whisper audio transcription
  // -------------------------------------------------

  async transcribeAudio({

    audioBlob,

    language = 'en',

    consent = false

  }) {

    if (!consent) {

      throw new Error(
        'Audio processing consent is required.'
      );

    }

    if (
      !(audioBlob instanceof Blob) ||
      audioBlob.size === 0
    ) {

      throw new Error(
        'Audio recording is empty or invalid.'
      );

    }

    if (audioBlob.size > MAX_AUDIO_BYTES) {

      throw new Error(
        'Audio recording exceeds 15 MB.'
      );

    }

    const normalizedLanguage = String(
      language || 'en'
    ).trim().toLowerCase();

    if (normalizedLanguage !== 'en') {

      throw new Error(
        'Currently only English is supported.'
      );

    }

    const filename = getAudioFilename(
      audioBlob.type
    );

    const formData = new FormData();

    formData.append(
      'audio',
      audioBlob,
      filename
    );

    formData.append(
      'language',
      normalizedLanguage
    );

    formData.append(
      'consent_to_ai_processing',
      'true'
    );

    const result = await request(

      '/api/speech/transcribe',

      formData,

      120000

    );

    if (
      result?.status !== 'success' ||
      !result.data ||
      typeof result.data.transcript !== 'string' ||
      typeof result.data.speech_detected !== 'boolean' ||
      !result.data.metrics ||
      typeof result.data.metrics !== 'object'
    ) {

      throw new Error(
        'Invalid speech transcription response.'
      );

    }

    return result.data;

  },


  // -------------------------------------------------
  // Context-aware transcript refinement
  // -------------------------------------------------

  async refineTranscript({

    whisperTranscript = '',

    browserTranscript = '',

    question = '',

    role = '',

    technicalTerms = [],

    consent = false

  }) {

    if (!consent) {

      throw new Error(
        'AI processing consent is required.'
      );

    }

    const whisper = String(
      whisperTranscript || ''
    ).trim();

    const browser = String(
      browserTranscript || ''
    ).trim();

    if (
      whisper.length > 20000 ||
      browser.length > 20000
    ) {

      throw new Error(
        'Transcript exceeds permitted length.'
      );

    }

    const terms = Array.isArray(technicalTerms)
      ? [

          ...new Set(

            technicalTerms

              .filter(
                term => typeof term === 'string'
              )

              .map(
                term => term.trim().slice(0, 100)
              )

              .filter(Boolean)

          )

        ].slice(0, 50)

      : [];

    const result = await request(

      '/api/speech/refine',

      {

        whisper_transcript: whisper,

        browser_transcript: browser,

        question: String(
          question || ''
        ).slice(0, 2000),

        role: String(
          role || ''
        ).slice(0, 150),

        technical_terms: terms,

        consent_to_ai_processing: consent

      },

      75000

    );

    if (
      result?.status !== 'success' ||
      !result.data ||
      typeof result.data.original_transcript !== 'string' ||
      typeof result.data.refined_transcript !== 'string' ||
      typeof result.data.refinement_status !== 'string' ||
      typeof result.data.requires_review !== 'boolean' ||
      typeof result.data.changed !== 'boolean'
    ) {

      throw new Error(
        'Invalid transcript refinement response.'
      );

    }

    return result.data;

  }

};
