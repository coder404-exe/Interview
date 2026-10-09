export const analysisSchema = {
  type: "object",
  properties: {
    answer_quality: {
      type: "integer",
      description: "A score from 0 to 10 evaluating the quality of the candidate's answer.",
      minimum: 0,
      maximum: 10
    },
    classification: {
      type: "string",
      description: "Categorization of the answer.",
      enum: [
        "strong", "adequate", "weak", "vague", "incomplete", "evasive",
        "contradictory", "misconception", "dont_know", "candidate_question", "off_topic"
      ]
    },
    topics_covered: {
      type: "array",
      items: { type: "string" },
      description: "List of topics adequately covered in the answer."
    },
    topics_missing: {
      type: "array",
      items: { type: "string" },
      description: "List of topics that were expected but missing from the answer."
    },
    interesting_points: {
      type: "array",
      items: { type: "string" },
      description: "Any uniquely interesting or deep points the candidate raised."
    },
    claims: {
      type: "array",
      items: { type: "string" },
      description: "Specific claims of experience or knowledge made by the candidate."
    },
    strong_areas: {
      type: "array",
      items: { type: "string" },
      description: "Specific areas where the candidate demonstrated strong competence."
    },
    weak_areas: {
      type: "array",
      items: { type: "string" },
      description: "Specific areas where the candidate demonstrated weakness or lack of understanding."
    },
    follow_up_needed: {
      type: "boolean",
      description: "Whether this answer specifically warrants a direct follow-up question."
    },
    recommended_strategy: {
      type: "string",
      description: "The strategy the interviewer should take next based on this answer.",
      enum: [
        "continue", "deepen", "clarify", "probe", "resolve_contradiction",
        "correct_and_probe", "simplify", "acknowledge_and_redirect", "topic_pivot"
      ]
    },
    reason: {
      type: "string",
      description: "Explanation for the recommended strategy and scores."
    }
  },
  required: [
    "answer_quality", "classification", "topics_covered", "topics_missing",
    "strong_areas", "weak_areas", "follow_up_needed", "recommended_strategy", "reason"
  ]
};
