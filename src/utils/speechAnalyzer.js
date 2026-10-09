
const FILLER_WORDS = new Set([
  'um',
  'uh',
  'erm',
  'ah',
  'hmm'
]);


function validNumber(value) {

  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0
  );

}


function numberOrNull(value) {

  return validNumber(value)
    ? value
    : null;

}


function round(value, decimals = 2) {

  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;

}


function normalizeWord(word) {

  return word
    .toLowerCase()
    .replace(/[^a-z']/g, '');

}


// -------------------------------------------------
// Browser transcript fallback
// -------------------------------------------------

export function analyzeTranscript(
  transcript,
  durationSeconds
) {

  const text = String(
    transcript || ''
  ).trim();

  const words = text
    ? text.split(/\s+/)
    : [];

  const wordCount = words.length;

  const duration = numberOrNull(
    durationSeconds
  );

  const overallWpm =
    duration !== null && duration > 0
      ? Math.round(wordCount * 60 / duration)
      : null;

  let fillerCount = 0;

  const foundFillers = new Set();

  for (const word of words) {

    const normalized = normalizeWord(word);

    if (FILLER_WORDS.has(normalized)) {

      fillerCount += 1;

      foundFillers.add(normalized);

    }

  }

  return {

    wordCount,

    wpm: overallWpm,

    overallWpm,

    speechSpanWpm: null,

    fillerCount,

    fillerWords: [...foundFillers].sort(),

    fillerPercentage: wordCount > 0
      ? round(fillerCount / wordCount * 100)
      : 0,

    pauseCount: null,

    totalPauseDuration: null,

    averagePauseDuration: null,

    durationSeconds: duration,

    speechDurationSeconds: null,

    leadingSilenceSeconds: null,

    trailingSilenceSeconds: null,

    pauses: [],

    pauseThresholdSeconds: null,

    timestampedWordCount: 0,

    timingAvailable: false,

    metricsSource: 'browser_transcript',

    fluencyScore: null

  };

}


// -------------------------------------------------
// Normalize Faster Whisper backend metrics
// -------------------------------------------------

export function normalizeWhisperMetrics(
  backendMetrics,
  transcript = '',
  durationSeconds = null
) {

  const fallback = analyzeTranscript(
    transcript,
    durationSeconds
  );

  if (
    !backendMetrics ||
    typeof backendMetrics !== 'object'
  ) {

    return fallback;

  }

  const wordCount = validNumber(
    backendMetrics.wordCount
  )
    ? backendMetrics.wordCount
    : fallback.wordCount;

  const duration =
    numberOrNull(
      backendMetrics.durationSeconds
    ) ?? fallback.durationSeconds;

  const overallWpm =
    numberOrNull(backendMetrics.overallWpm) ??
    numberOrNull(backendMetrics.wpm) ??
    (
      duration !== null && duration > 0
        ? Math.round(wordCount * 60 / duration)
        : null
    );

  const fillerCount = validNumber(
    backendMetrics.fillerCount
  )
    ? backendMetrics.fillerCount
    : fallback.fillerCount;

  const timingAvailable = (
    backendMetrics.timingAvailable === true &&
    validNumber(
      backendMetrics.timestampedWordCount
    ) &&
    backendMetrics.timestampedWordCount > 0
  );

  return {

    wordCount,

    wpm: overallWpm,

    overallWpm,

    speechSpanWpm: timingAvailable
      ? numberOrNull(
          backendMetrics.speechSpanWpm
        )
      : null,

    fillerCount,

    fillerWords: Array.isArray(
      backendMetrics.fillerWords
    )
      ? [
          ...new Set(
            backendMetrics.fillerWords
              .filter(word => typeof word === 'string')
          )
        ].sort()
      : fallback.fillerWords,

    fillerPercentage: wordCount > 0
      ? round(fillerCount / wordCount * 100)
      : 0,

    pauseCount: timingAvailable
      ? numberOrNull(backendMetrics.pauseCount)
      : null,

    totalPauseDuration: timingAvailable
      ? numberOrNull(
          backendMetrics.totalPauseDuration
        )
      : null,

    averagePauseDuration: timingAvailable
      ? numberOrNull(
          backendMetrics.averagePauseDuration
        )
      : null,

    durationSeconds: duration,

    speechDurationSeconds: timingAvailable
      ? numberOrNull(
          backendMetrics.speechDurationSeconds
        )
      : null,

    leadingSilenceSeconds: timingAvailable
      ? numberOrNull(
          backendMetrics.leadingSilenceSeconds
        )
      : null,

    trailingSilenceSeconds: timingAvailable
      ? numberOrNull(
          backendMetrics.trailingSilenceSeconds
        )
      : null,

    pauses:
      timingAvailable &&
      Array.isArray(backendMetrics.pauses)
        ? backendMetrics.pauses
        : [],

    pauseThresholdSeconds: numberOrNull(
      backendMetrics.pauseThresholdSeconds
    ),

    timestampedWordCount: timingAvailable
      ? backendMetrics.timestampedWordCount
      : 0,

    timingAvailable,

    metricsSource: timingAvailable
      ? 'whisper_word_timestamps'
      : 'whisper_transcript_only',

    fluencyScore: null

  };

}


// -------------------------------------------------
// Aggregate metrics across the entire interview
// -------------------------------------------------

export function aggregateSpeechMetrics(
  metricsArray = []
) {

  const metrics = Array.isArray(metricsArray)
    ? metricsArray.filter(
        item => item && typeof item === 'object'
      )
    : [];

  let totalWords = 0;

  let totalDuration = 0;

  let totalFillerCount = 0;

  let weightedWords = 0;

  let weightedDuration = 0;

  let speechSpanWords = 0;

  let totalSpeechSpan = 0;

  let totalPauses = 0;

  let totalPauseDuration = 0;

  let timedPauseCount = 0;

  let pauseMeasuredAnswers = 0;

  let pauseDurationMeasuredAnswers = 0;

  let answeredQuestions = 0;

  let whisperAnswers = 0;

  let browserAnswers = 0;

  const fillerWords = new Set();

  const sources = new Set();

  for (const item of metrics) {

    const wordCount = numberOrNull(
      item.wordCount
    ) ?? 0;

    const duration = numberOrNull(
      item.durationSeconds
    );

    const fillerCount = numberOrNull(
      item.fillerCount
    ) ?? 0;

    totalWords += wordCount;

    totalFillerCount += fillerCount;

    if (duration !== null) {

      totalDuration += duration;

    }

    if (wordCount > 0) {

      answeredQuestions += 1;

      if (duration !== null && duration > 0) {

        weightedWords += wordCount;

        weightedDuration += duration;

      }

    }

    if (Array.isArray(item.fillerWords)) {

      for (const word of item.fillerWords) {

        if (typeof word === 'string') {

          fillerWords.add(word);

        }

      }

    }

    if (item.metricsSource) {

      sources.add(item.metricsSource);

    }

    if (
      item.metricsSource === 'whisper_word_timestamps' ||
      item.metricsSource === 'whisper_transcript_only'
    ) {

      whisperAnswers += 1;

    }

    if (
      item.metricsSource === 'browser_transcript'
    ) {

      browserAnswers += 1;

    }

    if (item.timingAvailable === true) {

      if (
        validNumber(item.speechDurationSeconds) &&
        item.speechDurationSeconds > 0 &&
        wordCount > 0
      ) {

        speechSpanWords += wordCount;

        totalSpeechSpan +=
          item.speechDurationSeconds;

      }

      if (validNumber(item.pauseCount)) {

        totalPauses += item.pauseCount;

        pauseMeasuredAnswers += 1;

        if (validNumber(item.totalPauseDuration)) {

          totalPauseDuration +=
            item.totalPauseDuration;

          timedPauseCount += item.pauseCount;

          pauseDurationMeasuredAnswers += 1;

        }

      }

    }

  }

  const avgWpm = weightedDuration > 0
    ? Math.round(
        weightedWords * 60 / weightedDuration
      )
    : null;

  const avgSpeechSpanWpm = totalSpeechSpan > 0
    ? Math.round(
        speechSpanWords * 60 / totalSpeechSpan
      )
    : null;

  return {

    totalAnswers: metrics.length,

    answeredQuestions,

    totalWords,

    totalDurationSeconds: round(totalDuration),

    avgWpm,

    avgSpeechSpanWpm,

    fillerCount: totalFillerCount,

    fillerWords: [...fillerWords].sort(),

    fillerPercentage: totalWords > 0
      ? round(totalFillerCount / totalWords * 100)
      : 0,

    totalPauses: pauseMeasuredAnswers > 0
      ? totalPauses
      : null,

    avgPauses: pauseMeasuredAnswers > 0
      ? round(totalPauses / pauseMeasuredAnswers)
      : null,

    totalPauseDuration:
      pauseDurationMeasuredAnswers > 0
        ? round(totalPauseDuration)
        : null,

    averagePauseDuration: timedPauseCount > 0
      ? round(totalPauseDuration / timedPauseCount)
      : pauseDurationMeasuredAnswers > 0
        ? 0
        : null,

    totalSpeechSpanSeconds: totalSpeechSpan > 0
      ? round(totalSpeechSpan)
      : null,

    pauseMeasuredAnswers,

    pauseDurationMeasuredAnswers,

    whisperAnswers,

    browserAnswers,

    timingCoveragePercentage: metrics.length > 0
      ? round(
          pauseMeasuredAnswers /
          metrics.length * 100
        )
      : 0,

    metricsSource: sources.size === 1
      ? [...sources][0]
      : sources.size > 1
        ? 'mixed'
        : 'unavailable',

    fluencyScore: null

  };

}
