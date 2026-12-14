import { jsPDF } from 'jspdf';
import type { CareerAnalysisRecord } from '../types/career';

export function exportCareerReportPdf(analysis: CareerAnalysisRecord): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxWidth = pageWidth - margin * 2;
  let y = 52;

  const ensureSpace = (needed = 40) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 52;
    }
  };

  const addHeading = (title: string) => {
    ensureSpace(44);
    y += 10;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(76, 29, 149); // Deep violet
    doc.text(title, margin, y);
    y += 6;
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, y, pageWidth - margin, y);
    y += 16;
  };

  const addSubheading = (text: string) => {
    ensureSpace(24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(15, 23, 42);
    doc.text(text, margin, y);
    y += 14;
  };

  const addParagraph = (text: string, indent = 0) => {
    if (!text) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(51, 65, 85);
    const lines = doc.splitTextToSize(text, maxWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(16);
      doc.text(line, margin + indent, y);
      y += 13;
    }
    y += 4;
  };

  // Cover Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 108, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.setTextColor(255, 255, 255);
  doc.text('CAREERFORGE AI — Personalized Career Strategy Report', margin, 44);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  const candidate = analysis.profile?.fullName || analysis.profile?.title || 'Candidate';
  const targetRole = analysis.selectedCareerPath || 'Target Career Path';
  doc.text(
    `Candidate: ${candidate}  |  Target Path: ${targetRole}  |  Generated: ${new Date(
      analysis.updatedAt,
    ).toLocaleDateString()}`,
    margin,
    68,
  );
  doc.text(
    `Readiness Score: ${analysis.skillGapReport?.readinessScore ?? 'N/A'}%  |  Timeline: ${
      analysis.roadmapReport?.selectedDurationLabel || analysis.preferredDuration
    }`,
    margin,
    86,
  );

  y = 134;

  // Coordinator Strategy
  if (analysis.coordinatorReport) {
    addHeading('1. Executive Strategy & Coordinator Validation');
    addParagraph(analysis.coordinatorReport.executiveStrategy);
    addSubheading(
      `Validation Status: ${analysis.coordinatorReport.validationStatus}`,
    );
    for (const step of analysis.coordinatorReport.immediateNextSteps) {
      addParagraph(`• ${step}`, 10);
    }
  }

  // Resume Intelligence
  if (analysis.resumeIntelligence) {
    addHeading('2. Resume Intelligence & ATS Alignment');
    addParagraph(analysis.resumeIntelligence.candidateSummary);
    addSubheading(
      `Estimated Alignment Band: ${analysis.resumeIntelligence.atsCompatibilityAnalysis.estimatedAlignmentBand}`,
    );
    addParagraph(analysis.resumeIntelligence.atsCompatibilityAnalysis.disclaimer);
    addSubheading('Key Strengths');
    for (const s of analysis.resumeIntelligence.strengths) {
      addParagraph(`• ${s}`, 10);
    }
    addSubheading('Priority Improvements');
    for (const imp of analysis.resumeIntelligence.improvementSuggestions) {
      addParagraph(`• ${imp}`, 10);
    }
  }

  // Skill Gap Report
  if (analysis.skillGapReport) {
    addHeading('3. Skill Gap Diagnostic');
    addParagraph(
      `Evaluated Role: ${analysis.skillGapReport.targetRoleEvaluated} · Readiness: ${analysis.skillGapReport.readinessScore}% · Overall Gap: ${analysis.skillGapReport.overallGapPercentage}%`,
    );
    addParagraph(`Methodology: ${analysis.skillGapReport.methodologyExplanation}`);
    for (const sk of analysis.skillGapReport.skills) {
      addSubheading(
        `${sk.skill} [${sk.category.toUpperCase()} · Priority: ${sk.priority}] — Current ${sk.currentProficiency}% / Required ${sk.requiredProficiency}%`,
      );
      addParagraph(sk.recommendation, 10);
    }
  }

  // Career Paths
  if (analysis.careerPathsReport) {
    addHeading('4. Recommended Career Paths');
    addParagraph(analysis.careerPathsReport.comparisonSummary);
    for (const cp of analysis.careerPathsReport.paths) {
      addSubheading(
        `${cp.title} — Compatibility: ${cp.compatibilityScore}% · Prep: ${cp.estimatedPreparationTime}`,
      );
      addParagraph(cp.whyItMatches, 10);
    }
  }

  // 6-Phase Roadmap
  if (analysis.roadmapReport) {
    addHeading('5. Personalized 6-Phase Learning Roadmap');
    addParagraph(analysis.roadmapReport.pacingDisclaimer);
    for (const phase of analysis.roadmapReport.phases) {
      addSubheading(
        `Phase ${phase.phaseNumber}: ${phase.phaseTitle} (${phase.estimatedDuration})`,
      );
      addParagraph(`Objectives: ${phase.learningObjectives.join('; ')}`, 10);
      addParagraph(`Skills: ${phase.skillsToAcquire.join(', ')}`, 10);
      addParagraph(`Assignments: ${phase.practicalAssignments.join('; ')}`, 10);
    }
  }

  // Resources
  if (analysis.resourceLibrary) {
    addHeading('6. Verified Learning Resources');
    addParagraph(analysis.resourceLibrary.verificationNote);
    for (const res of analysis.resourceLibrary.resources.slice(0, 18)) {
      addSubheading(`${res.name} (${res.category} · ${res.costType})`);
      addParagraph(`${res.platform} · ${res.estimatedLearningTime} · ${res.url}`, 10);
    }
  }

  const safeSlug = (analysis.selectedCareerPath || 'career-report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`careerforge-${safeSlug}.pdf`);
}

export function exportRoadmapMarkdown(analysis: CareerAnalysisRecord): void {
  const rm = analysis.roadmapReport;
  if (!rm) return;
  const completed = new Set(analysis.completedItems?.tasks || []);
  const milestonesDone = new Set(analysis.completedItems?.milestones || []);

  const lines: string[] = [
    `# CAREERFORGE AI — Personalized Learning Roadmap`,
    `**Target Career Path:** ${rm.targetCareerPath}`,
    `**Duration:** ${rm.selectedDurationLabel} (${rm.dailyHoursBudget} hrs/day)`,
    ``,
    `> ${rm.pacingDisclaimer}`,
    ``,
  ];

  for (const phase of rm.phases) {
    lines.push(`## Phase ${phase.phaseNumber}: ${phase.phaseTitle} (${phase.estimatedDuration})`);
    lines.push(`### Learning Objectives`);
    phase.learningObjectives.forEach((o) => lines.push(`- ${o}`));
    lines.push(`### Topics to Cover`);
    phase.topicsToCover.forEach((t) => lines.push(`- ${t}`));
    lines.push(`### Skills to Acquire`);
    lines.push(phase.skillsToAcquire.join(', '));
    lines.push(`### Practical Assignments`);
    phase.practicalAssignments.forEach((a) => lines.push(`- ${a}`));
    lines.push(`### Milestones`);
    phase.milestones.forEach((m) =>
      lines.push(`- [${milestonesDone.has(m.id) ? 'x' : ' '}] **${m.title}**: ${m.deliverable}`),
    );
    lines.push(`### Completion Criteria`);
    phase.completionCriteria.forEach((c) => lines.push(`- ${c}`));
    lines.push(``);
  }

  lines.push(`## Weekly Sprint Schedule`);
  for (const wk of rm.weeklyPlan) {
    lines.push(`### ${wk.weekLabel} — ${wk.focusArea} (~${wk.estimatedHours} hrs)`);
    wk.tasks.forEach((t, idx) => {
      const id = `${wk.id}-t-${idx}`;
      lines.push(`- [${completed.has(id) ? 'x' : ' '}] ${t}`);
    });
    lines.push(``);
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `careerforge-roadmap-${rm.targetCareerPath.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
  a.click();
  URL.revokeObjectURL(url);
}
