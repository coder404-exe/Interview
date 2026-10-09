
import { analysisSchema } from '../ml/schemas/analysisSchema';
import { evaluationSchema } from '../ml/schemas/evaluationSchema';
import {
  ANSWER_ANALYSIS_PROMPT,
  NEXT_QUESTION_PROMPT,
  FINAL_EVALUATION_PROMPT
} from '../ml/prompts/systemPrompts';

import {
  getInitialAdaptiveState,
  updateAdaptiveState
} from '../ml/interviewState';

import { backendService } from './backendService';

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

const BASE =
  'https://generativelanguage.googleapis.com/v1beta/models';

const MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash-lite'
];

function checkKey() {
  if (!API_KEY || API_KEY === 'your_gemini_api_key_here') {
    throw new Error('Gemini API key not set in .env');
  }
}

// ── Simple single-turn call ──────────────────────────

async function callGemini(prompt) {

  checkKey();

  let lastErr;

  for (const model of MODELS) {

    try {

      const res = await fetch(
        `${BASE}/${model}:generateContent?key=${API_KEY}`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify({
            contents: [
              {
                parts: [{ text: prompt }]
              }
            ],

            generationConfig: {
              temperature: 0.6,
              maxOutputTokens: 2048
            }
          })
        }
      );

      if (!res.ok) {

        const e = await res.json().catch(() => ({}));

        lastErr = new Error(
          e?.error?.message || `HTTP ${res.status}`
        );

        continue;
      }

      const data = await res.json();

      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error('Empty response');
      }

      return text;

    } catch (e) {

      lastErr = e;

    }
  }

  throw lastErr || new Error('All Gemini models failed');
}

// ── Structured JSON Call ─────────────────────────────

async function callGeminiStructured(
  prompt,
  schema,
  contents = null
) {

  checkKey();

  let lastErr;

  for (const model of MODELS) {

    try {

      const body = {

        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          responseSchema: schema
        }

      };

      if (contents) {

        body.system_instruction = {
          parts: [{ text: prompt }]
        };

        body.contents = contents;

      } else {

        body.contents = [
          {
            parts: [{ text: prompt }]
          }
        ];

      }

      const res = await fetch(
        `${BASE}/${model}:generateContent?key=${API_KEY}`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify(body)
        }
      );

      if (!res.ok) {

        const e = await res.json().catch(() => ({}));

        lastErr = new Error(
          e?.error?.message || `HTTP ${res.status}`
        );

        continue;

      }

      const data = await res.json();

      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error('Empty response');
      }

      return JSON.parse(text);

    } catch (e) {

      lastErr = e;

    }

  }

  throw lastErr || new Error(
    'All Gemini models failed for structured output'
  );
}

// ── Original multi-turn conversational helper ────────

async function callGeminiMultiTurn(
  systemInstruction,
  contents
) {

  checkKey();

  let lastErr;

  for (const model of MODELS) {

    try {

      const res = await fetch(
        `${BASE}/${model}:generateContent?key=${API_KEY}`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify({

            system_instruction: {
              parts: [
                {
                  text: systemInstruction
                }
              ]
            },

            contents,

            generationConfig: {
              temperature: 0.75,
              maxOutputTokens: 512
            }

          })
        }
      );

      if (!res.ok) {

        const e = await res.json().catch(() => ({}));

        lastErr = new Error(
          e?.error?.message || `HTTP ${res.status}`
        );

        continue;

      }

      const data = await res.json();

      const text =
        data?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error('Empty response');
      }

      return text.trim();

    } catch (e) {

      lastErr = e;

    }

  }

  throw lastErr || new Error('All Gemini models failed');
}

// ── NEW: Backend Adaptive Interview Pipeline ─────────

export async function getNextInterviewQuestion({
  role,
  duration = 10,
  resumeFile,
  conversationHistory = [],
  adaptiveState,
  remainingSeconds = duration * 60
}) {

  let state = {
    ...getInitialAdaptiveState(),
    ...structuredClone(adaptiveState || {})
  };

  const research = {
    ...(state.research || {})
  };

  const interviewMode =
    research.interview_mode || 'company';

  if (
    !['company', 'general'].includes(interviewMode)
  ) {

    throw new Error('Invalid interview mode.');

  }

  const isCompanyMode =
    interviewMode === 'company';

  const company = isCompanyMode
    ? String(research.company || '').trim()
    : '';

  if (isCompanyMode && !company) {

    throw new Error(
      'Company details are required for this interview.'
    );

  }

  if (research.consentToAIProcessing !== true) {

    throw new Error(
      'AI processing consent is required. Please start a new interview.'
    );

  }

  const targetRole = String(
    research.role || role || ''
  ).trim();

  if (!targetRole) {

    throw new Error('Target interview role is required.');

  }

  research.interview_mode = interviewMode;
  research.company = company;
  research.role = targetRole;

  // Prevent company-specific context from leaking
  // into a general interview.

  if (!isCompanyMode) {

    research.selected_job = null;
    research.sources = [];

  }

  // Normalize conversation history.

  const history = conversationHistory
    .filter(turn =>
      turn &&
      ['user', 'model'].includes(turn.role) &&
      typeof turn.text === 'string' &&
      turn.text.trim()
    )
    .map(turn => ({
      role: turn.role,
      text: turn.text.trim()
    }));

  // Avoid sending duplicate research and history.

  const {
    research: storedResearch,
    previousQuestions,
    previousAnswers,
    ...compactState
  } = state;

  // Send the interview context to FastAPI.

  const result = await backendService.nextQuestion({

    interviewMode,

    company,

    role: targetRole,

    duration,

    remainingSeconds,

    conversationHistory: history,

    research,

    adaptiveState: compactState,

    consent: true

  });

  const lastTurn =
    history[history.length - 1];

  const previousTurn =
    history[history.length - 2];

  const analysis = result.analysis || null;

  const isClarification =
    result.question_type === 'clarification' ||
    analysis?.recommended_strategy ===
      'resolve_contradiction' ||
    state.lastQuestionType === 'clarification';

  // Clarification is not technical assessment.

  const scoringAnalysis = isClarification
    ? null
    : analysis;

  if (
    lastTurn?.role === 'user' &&
    previousTurn?.role === 'model'
  ) {

    state = updateAdaptiveState(
      state,
      scoringAnalysis,
      previousTurn.text,
      lastTurn.text
    );

  }

  state.questionCount = history.filter(
    turn => turn.role === 'model'
  ).length;

  state.research = research;

  state.lastQuestionType =
    result.question_type;

  state.lastDifficulty =
    result.difficulty;

  state.lastPersonalizationSource =
    result.personalization_source;

  state.lastExecutionTime =
    result.execution_time;

  state.lastAnalysis =
    scoringAnalysis;

  console.info(
    '[InterviewAI] Adaptive question generated',
    {
      interviewMode,
      executionTime: result.execution_time,
      questionType: result.question_type,
      difficulty: result.difficulty,
      source: result.personalization_source
    }
  );

  return {

    question: result.question,

    shouldEnd: result.should_end,

    adaptiveState: state,

    analysis: scoringAnalysis,

    difficulty: result.difficulty,

    questionType: result.question_type,

    personalizationSource:
      result.personalization_source,

    executionTime:
      result.execution_time

  };

}

// ── Original Feedback Generation ────────────────────

export async function generateFeedback({
  role,
  questions,
  responses,
  speechMetrics,
  emotionSummary
}) {

  const qa = questions.map((q, i) =>

    `Q${i + 1}: ${q}\nAnswer: ${
      responses[i] || '(no answer given)'
    }`

  ).join('\n\n');

  const prompt = `${FINAL_EVALUATION_PROMPT}

Role: ${role}

TRANSCRIPT:
${qa}

SPEECH ANALYTICS:
- Avg words/min: ${speechMetrics.avgWpm}
- Filler words: ${speechMetrics.fillerCount} (${speechMetrics.fillerWords?.join(', ') || 'none'})
- Fluency score: ${speechMetrics.fluencyScore}%

EMOTION ANALYSIS:
${JSON.stringify(emotionSummary, null, 2)}`;

  try {

    const data = await callGeminiStructured(
      prompt,
      evaluationSchema
    );

    return data;

  } catch (err) {

    console.error(
      'Structured feedback failed, falling back to manual parsing',
      err
    );

    const text = await callGemini(
      prompt + "\\n\\nProvide ONLY valid JSON matching the schema."
    );

    const clean = text
      .replace(/```json|```/g, '')
      .trim();

    const s = clean.indexOf('{');

    const e = clean.lastIndexOf('}');

    return JSON.parse(
      clean.slice(s, e + 1)
    );

  }
}

// ── Original Fallback Question Bank ──────────────────

export function getFallbackQuestions(role, count = 5) {

  const banks = {

    'Software Engineer': [

      'Tell me about yourself and your programming background.',

      'Describe a project you are most proud of. What was your role and what challenges did you face?',

      'How do you approach debugging a problem you have never seen before?',

      'Explain the difference between an array and a linked list. When would you use each?',

      'Tell me about a time you had a disagreement with a teammate. How did you handle it?',

      'What is the difference between SQL and NoSQL databases? Can you give an example use case for each?',

      'How do you prioritize tasks when you have multiple deadlines at once?'

    ],

    'Product Manager': [

      'Tell me about a product you admire and why.',

      'How would you prioritize features when resources are limited?',

      'Describe a time you made a decision with limited data.',

      'How do you gather feedback from users and turn it into actionable requirements?',

      'Walk me through how you would launch a new feature end-to-end.',

      'How do you handle conflict between engineering and business stakeholders?',

      'What metrics would you use to measure the success of a new feature?'

    ],

    'Data Scientist': [

      'Walk me through a data science project you have worked on end-to-end.',

      'What is the difference between supervised and unsupervised learning?',

      'How do you handle missing data in a dataset?',

      'Explain overfitting and how you would prevent it.',

      'How would you explain the results of a machine learning model to a non-technical stakeholder?',

      'What is cross-validation and why is it useful?',

      'Describe a time when your model did not perform as expected. What did you do?'

    ],

    'HR Manager': [

      'How do you handle a conflict between two employees on the same team?',

      'Describe your approach to recruiting and hiring top talent.',

      'How do you measure employee engagement and satisfaction?',

      'Tell me about a difficult conversation you had with an employee.',

      'How do you ensure fair and unbiased hiring decisions?',

      'What strategies do you use for employee retention?',

      'How do you stay up-to-date with employment laws and HR best practices?'

    ],

    'Marketing Manager': [

      'Describe a marketing campaign you led. What was the result?',

      'How do you define and measure success for a marketing campaign?',

      'How do you approach creating a content strategy from scratch?',

      'Tell me about a campaign that did not go as planned. What did you learn?',

      'How do you balance data-driven decisions with creative thinking?',

      'How do you approach brand building for a new product?',

      'How do you prioritize marketing channels with a limited budget?'

    ]

  };

  const generic = [

    'Tell me about yourself.',

    'What are your greatest strengths?',

    'Describe a challenge you overcame at work.',

    'Where do you see yourself in 3 years?',

    'Why are you interested in this role?',

    'Tell me about a time you demonstrated leadership.',

    'How do you handle stress and tight deadlines?'

  ];

  return (banks[role] || generic).slice(0, count);
}
