import jsPDF from 'jspdf';

export function generateInterviewPDF(session, report) {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  // Helper to add text and manage pagination
  const addText = (text, fontSize = 12, isBold = false, color = [0, 0, 0]) => {
    if (!text) return;
    doc.setFontSize(fontSize);
    doc.setFont('helvetica', isBold ? 'bold' : 'normal');
    doc.setTextColor(color[0], color[1], color[2]);
    
    const lines = doc.splitTextToSize(text, contentWidth);
    
    // Check if we need a new page
    const lineHeight = fontSize * 0.4;
    const requiredHeight = lines.length * lineHeight;
    
    if (y + requiredHeight > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
    
    doc.text(lines, margin, y);
    y += requiredHeight + 4; // Add a small bottom margin
  };

  const addSpacing = (space = 10) => {
    y += space;
    if (y > pageHeight - margin) {
      doc.addPage();
      y = margin;
    }
  };

  // --- COVER / SUMMARY ---
  addText('InterviewAI Report', 24, true, [24, 144, 255]);
  addSpacing(5);
  
  if (session?.userId) addText(`Candidate ID: ${session.userId}`, 12);
  addText(`Role: ${session?.role || 'Not available'}`, 12);
  
  const dateStr = report?.createdAt ? new Date(report.createdAt).toLocaleDateString() : 'Not available';
  addText(`Date: ${dateStr}`, 12);
  addText(`Duration: ${session?.duration ? session.duration + ' minutes' : 'Not available'}`, 12);
  addSpacing(10);
  
  addText(`Overall Score: ${report?.overallScore ?? 'N/A'}/100`, 16, true);
  addText(report?.summary || 'No summary available.', 12, false, [100, 100, 100]);
  addSpacing(15);

  // --- SCORE SUMMARY ---
  addText('SCORE SUMMARY', 16, true);
  addSpacing(5);
  
  const scores = [];
  if (report?.confidenceScore !== undefined) scores.push(`Confidence: ${report.confidenceScore}/100`);
  if (report?.communicationScore !== undefined) scores.push(`Communication: ${report.communicationScore}/100`);
  if (report?.fluencyScore !== undefined) scores.push(`Fluency: ${report.fluencyScore}/100`);
  if (report?.technicalScore !== undefined) scores.push(`Technical: ${report.technicalScore}/100`);
  
  if (scores.length > 0) {
    scores.forEach(s => addText(`• ${s}`, 12));
  } else {
    addText('No detailed scores available.', 12);
  }
  addSpacing(15);

  // --- STRENGTHS ---
  addText('STRENGTHS', 16, true, [46, 204, 113]);
  addSpacing(5);
  const strengths = report?.strengths || [];
  const adaptiveStrengths = session?.adaptiveState?.strongTopics || [];
  const combinedStrengths = Array.from(new Set([...strengths, ...adaptiveStrengths]));
  
  if (combinedStrengths.length > 0) {
    combinedStrengths.forEach(s => addText(`• ${s}`, 12));
  } else {
    addText('Not available', 12);
  }
  addSpacing(15);

  // --- IMPROVEMENT AREAS ---
  addText('IMPROVEMENT AREAS', 16, true, [231, 76, 60]);
  addSpacing(5);
  const weaknesses = report?.weaknesses || [];
  const adaptiveWeaknesses = session?.adaptiveState?.weakTopics || [];
  const combinedWeaknesses = Array.from(new Set([...weaknesses, ...adaptiveWeaknesses]));
  
  if (combinedWeaknesses.length > 0) {
    combinedWeaknesses.forEach(w => addText(`• ${w}`, 12));
  } else {
    addText('Not available', 12);
  }
  addSpacing(15);

  // --- PERSONALIZED RECOMMENDATIONS ---
  addText('RECOMMENDATIONS', 16, true, [155, 89, 182]);
  addSpacing(5);
  if (report?.suggestions && report.suggestions.length > 0) {
    report.suggestions.forEach(s => addText(`• ${s}`, 12));
  } else {
    addText('Not available', 12);
  }
  addSpacing(20);

  // --- QUESTION-BY-QUESTION ANALYSIS & TRANSCRIPT ---
  addText('QUESTION-BY-QUESTION ANALYSIS', 18, true);
  addSpacing(10);

  const questions = session?.questions || [];
  const responses = session?.responses || [];
  const qFeedback = report?.questionFeedback || [];

  if (questions.length === 0) {
    addText('No transcript available.', 12);
  } else {
    questions.forEach((q, i) => {
      addText(`Question ${i + 1}`, 14, true);
      addText(q, 12, false, [60, 60, 60]);
      addSpacing(5);
      
      addText('Candidate Answer:', 12, true);
      addText(responses[i] || '(No answer provided)', 12);
      addSpacing(5);

      // Check for detailed feedback (from adaptive state or final feedback array)
      const fb = qFeedback.find(f => f.question?.includes(String(i + 1)) || f.question === q) || qFeedback[i];
      if (fb) {
        if (fb.score !== undefined) addText(`Score: ${fb.score}/100`, 12, true);
        if (fb.classification) addText(`Classification: ${fb.classification}`, 12);
        if (fb.feedback) addText(`Feedback: ${fb.feedback}`, 12, false, [100, 100, 100]);
        if (fb.recommended_strategy) addText(`Strategy: ${fb.recommended_strategy}`, 12);
        if (fb.reason) addText(`Reasoning: ${fb.reason}`, 12, false, [100, 100, 100]);
      }
      
      addSpacing(15);
    });
  }

  doc.save('InterviewAI-Report.pdf');
}
