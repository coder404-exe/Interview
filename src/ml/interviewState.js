export function getInitialAdaptiveState() {
  return {
    stage: 'introduction', // introduction, core, technical, closing
    questionCount: 0,
    answerQualityHistory: [],
    strongTopics: [],
    weakTopics: [],
    unresolvedPoints: [],
    recentTopics: [],
    previousQuestions: [],
    previousAnswers: []
  };
}

export function updateAdaptiveState(currentState, analysis, question, answer) {
  const state = currentState || getInitialAdaptiveState();
  
  // Track history
  state.questionCount += 1;
  state.previousQuestions.push(question);
  if (answer) state.previousAnswers.push(answer);
  
  if (!analysis) return state;

  // Track answer quality
  if (analysis.answer_quality !== undefined) {
    state.answerQualityHistory.push(analysis.answer_quality);
  }

  // Update strong/weak topics without duplicates
  if (analysis.strong_areas) {
    analysis.strong_areas.forEach(t => {
      if (!state.strongTopics.includes(t)) state.strongTopics.push(t);
      // If it was previously weak, maybe they improved?
      state.weakTopics = state.weakTopics.filter(wt => wt !== t);
    });
  }

  if (analysis.weak_areas) {
    analysis.weak_areas.forEach(t => {
      if (!state.weakTopics.includes(t)) state.weakTopics.push(t);
    });
  }

  // Track unresolved points based on strategy
  if (analysis.follow_up_needed && analysis.recommended_strategy !== 'continue' && analysis.recommended_strategy !== 'topic_pivot') {
    state.unresolvedPoints.push({
      topic: analysis.topics_missing?.[0] || 'Clarification needed',
      strategy: analysis.recommended_strategy
    });
  } else {
    // Clear resolved points if they were just addressed
    if (state.unresolvedPoints.length > 0 && analysis.answer_quality > 6) {
      state.unresolvedPoints.shift(); // Naive resolution
    }
  }

  // Track recent topics to avoid repetition
  if (analysis.topics_covered) {
    state.recentTopics = [...analysis.topics_covered, ...state.recentTopics].slice(0, 5); // Keep last 5
  }

  // Determine stage progression
  if (state.questionCount === 1) {
    state.stage = 'core';
  } else if (state.questionCount > 4 && state.stage !== 'closing') {
    // Optionally trigger technical stage if it hasn't happened
    state.stage = 'technical';
  }

  return state;
}
