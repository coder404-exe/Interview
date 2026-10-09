export const evaluationSchema = {
  type: "object",
  properties: {
    overallScore: { type: "integer" },
    confidenceScore: { type: "integer" },
    communicationScore: { type: "integer" },
    fluencyScore: { type: "integer" },
    technicalScore: { type: "integer" },
    strengths: { type: "array", items: { type: "string" } },
    weaknesses: { type: "array", items: { type: "string" } },
    suggestions: { type: "array", items: { type: "string" } },
    questionFeedback: {
      type: "array",
      items: {
        type: "object",
        properties: {
          question: { type: "string" },
          score: { type: "integer" },
          feedback: { type: "string" }
        },
        required: ["question", "score", "feedback"]
      }
    },
    summary: { type: "string" }
  },
  required: [
    "overallScore", "confidenceScore", "communicationScore", "fluencyScore",
    "technicalScore", "strengths", "weaknesses", "suggestions",
    "questionFeedback", "summary"
  ]
};
