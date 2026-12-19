import type { Response } from "express";
import type { AuthRequest } from "../middleware/auth.ts";
import ResumeAnalysis from "../model/ResumeAnalysis.ts";

interface AnalysisResult {
  atsScore: number;
  breakdown: {
    keywords: number;
    formatting: number;
    impact: number;
    completeness: number;
  };
  matchedKeywords: string[];
  missingKeywords: string[];
  strengths: string[];
  recommendations: string[];
  rewrites: { original: string; improved: string }[];
  summary: string;
  engine: "openai" | "ats-heuristic";
}

const ROLE_KEYWORDS: Record<string, string[]> = {
  "software engineer": [
    "typescript",
    "javascript",
    "react",
    "node.js",
    "python",
    "api",
    "rest",
    "sql",
    "git",
    "docker",
    "aws",
    "ci/cd",
    "testing",
    "microservices",
    "agile",
  ],
  "product manager": [
    "roadmap",
    "kpi",
    "okr",
    "stakeholder",
    "user research",
    "a/b testing",
    "analytics",
    "agile",
    "scrum",
    "go-to-market",
    "retention",
    "conversion",
    "sql",
    "prioritization",
  ],
  "data scientist": [
    "python",
    "sql",
    "machine learning",
    "pandas",
    "scikit-learn",
    "tensorflow",
    "pytorch",
    "statistics",
    "a/b testing",
    "data visualization",
    "nlp",
    "etl",
    "spark",
  ],
  "ui/ux designer": [
    "figma",
    "wireframing",
    "prototyping",
    "user research",
    "design system",
    "accessibility",
    "usability testing",
    "typography",
    "interaction design",
    "responsive",
  ],
};

const ACTION_VERBS = [
  "architected",
  "built",
  "created",
  "delivered",
  "designed",
  "developed",
  "drove",
  "engineered",
  "established",
  "expanded",
  "implemented",
  "improved",
  "increased",
  "launched",
  "led",
  "managed",
  "mentored",
  "optimized",
  "reduced",
  "scaled",
  "spearheaded",
  "streamlined",
];

const STOP_WORDS = new Set([
  "about", "above", "after", "again", "against", "all", "also", "and", "any",
  "are", "because", "been", "before", "being", "below", "between", "both",
  "but", "can", "could", "did", "does", "doing", "down", "during", "each",
  "few", "for", "from", "further", "had", "has", "have", "having", "her",
  "here", "hers", "herself", "him", "himself", "his", "how", "into", "its",
  "itself", "just", "more", "most", "must", "myself", "nor", "not", "now",
  "off", "once", "only", "other", "our", "ours", "ourselves", "out", "over",
  "own", "same", "she", "should", "some", "such", "than", "that", "the",
  "their", "theirs", "them", "themselves", "then", "there", "these", "they",
  "this", "those", "through", "too", "under", "until", "very", "was", "were",
  "what", "when", "where", "which", "while", "who", "whom", "why", "will",
  "with", "would", "you", "your", "yours", "yourself", "role", "team", "work",
  "experience", "years", "looking", "strong", "ability", "skills", "required",
]);

function extractTextFromBuffer(buffer: Buffer, mimetype: string, originalName: string): string {
  const lower = originalName.toLowerCase();
  if (mimetype === "application/pdf" || lower.endsWith(".pdf")) {
    const raw = buffer.toString("latin1");
    const textMatches: string[] = [];
    const parenRegex = /\(([^()\\]{2,200})\)/g;
    let match: RegExpExecArray | null;
    while ((match = parenRegex.exec(raw)) !== null) {
      const captured = match[1] || "";
      const cleaned = captured.replace(/[^\x20-\x7E\n\r]/g, " ").trim();
      if (cleaned.length > 2 && /[a-zA-Z]{2,}/.test(cleaned)) {
        textMatches.push(cleaned);
      }
    }
    return textMatches.join(" ").replace(/\s+/g, " ").trim();
  }
  return buffer.toString("utf-8").trim();
}

function extractJobKeywords(jobDescription: string, targetRole: string): string[] {
  if (jobDescription.trim().length > 20) {
    const tokens = jobDescription
      .toLowerCase()
      .replace(/[^a-z0-9+#./\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

    const freq = new Map<string, number>();
    for (const token of tokens) {
      freq.set(token, (freq.get(token) || 0) + 1);
    }
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 16)
      .map(([word]) => word);
  }

  const normalizedRole = targetRole.toLowerCase().trim();
  for (const [roleKey, keywords] of Object.entries(ROLE_KEYWORDS)) {
    if (normalizedRole.includes(roleKey) || roleKey.includes(normalizedRole)) {
      return keywords;
    }
  }
  return ROLE_KEYWORDS["software engineer"] || [];
}

function runHeuristicAnalysis(
  resumeText: string,
  targetRole: string,
  jobDescription: string
): AnalysisResult {
  const lower = resumeText.toLowerCase();
  const words = resumeText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lines = resumeText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Keyword matching
  const targetKeywords = extractJobKeywords(jobDescription, targetRole);
  const matchedKeywords = targetKeywords.filter((kw) => lower.includes(kw));
  const missingKeywords = targetKeywords.filter((kw) => !lower.includes(kw));
  const keywordRatio =
    targetKeywords.length > 0 ? matchedKeywords.length / targetKeywords.length : 0.7;
  const keywordsScore = Math.min(100, Math.round(35 + keywordRatio * 65));

  // 2. Completeness check
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(resumeText);
  const hasLink = /(linkedin\.com|github\.com|portfolio|https?:\/\/)/i.test(resumeText);
  const hasExperience = /(experience|employment|work history)/i.test(resumeText);
  const hasEducation = /(education|university|bachelor|master|b\.s\.|m\.s\.|degree)/i.test(resumeText);
  const hasSkills = /(skills|technologies|tech stack|competencies)/i.test(resumeText);
  const hasProjects = /(projects|achievements|certifications)/i.test(resumeText);

  const completenessChecks = [
    hasEmail,
    hasLink,
    hasExperience,
    hasEducation,
    hasSkills,
    hasProjects,
  ];
  const completenessScore = Math.round(
    (completenessChecks.filter(Boolean).length / completenessChecks.length) * 100
  );

  // 3. Formatting & Length
  const bulletLines = lines.filter((l) => /^[-•*]/.test(l));
  let formattingScore = 60;
  if (wordCount >= 220 && wordCount <= 900) formattingScore += 20;
  else if (wordCount >= 120) formattingScore += 10;
  if (bulletLines.length >= 4) formattingScore += 20;
  else if (bulletLines.length >= 1) formattingScore += 10;
  formattingScore = Math.min(100, formattingScore);

  // 4. Impact & Metrics
  const metricMatches = resumeText.match(/(\d+%|\$\d+|\d+x|\d+\+|\b\d{2,}\b)/g) || [];
  const usedVerbs = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(resumeText));
  const impactScore = Math.min(
    100,
    Math.round(30 + Math.min(metricMatches.length, 6) * 7 + Math.min(usedVerbs.length, 7) * 4)
  );

  const atsScore = Math.round(
    keywordsScore * 0.35 +
      impactScore * 0.25 +
      formattingScore * 0.2 +
      completenessScore * 0.2
  );

  // Strengths
  const strengths: string[] = [];
  if (matchedKeywords.length >= 5) {
    strengths.push(
      `Strong keyword alignment (${matchedKeywords.length} relevant skills detected for ${targetRole || "your target role"}).`
    );
  }
  if (metricMatches.length >= 3) {
    strengths.push("Good use of quantified metrics and measurable outcomes.");
  }
  if (usedVerbs.length >= 4) {
    strengths.push(`Effective action verbs used (${usedVerbs.slice(0, 4).join(", ")}).`);
  }
  if (hasExperience && hasEducation && hasSkills) {
    strengths.push("Core ATS sections (Experience, Skills, Education) are clearly structured.");
  }
  if (strengths.length === 0) {
    strengths.push("Resume text is clean and parseable by standard ATS parsers.");
  }

  // Recommendations
  const recommendations: string[] = [];
  if (missingKeywords.length > 0) {
    recommendations.push(
      `Incorporate missing high-impact keywords where applicable: ${missingKeywords.slice(0, 5).join(", ")}.`
    );
  }
  if (metricMatches.length < 3) {
    recommendations.push(
      "Quantify more bullet points with concrete numbers (e.g., '% improvement', 'latency reduced by ms', 'users served')."
    );
  }
  if (!hasLink) {
    recommendations.push(
      "Add clickable links to your LinkedIn, GitHub, or portfolio in the header."
    );
  }
  if (bulletLines.length < 4) {
    recommendations.push(
      "Use concise bullet points starting with strong action verbs instead of dense paragraphs."
    );
  }
  if (wordCount < 200) {
    recommendations.push(
      "Expand your experience and project descriptions with technical depth and business impact."
    );
  }

  // Bullet Rewrites
  const candidateLines = (bulletLines.length > 0 ? bulletLines : lines)
    .map((l) => l.replace(/^[-•*]\s*/, ""))
    .filter((l) => l.length > 20 && l.length < 180)
    .slice(0, 2);

  const rewrites = candidateLines.map((orig) => {
    const hasMetric = /\d+%|\$\d+|\d+x/.test(orig);
    if (hasMetric) {
      return {
        original: orig,
        improved: `Spearheaded ${orig.charAt(0).toLowerCase() + orig.slice(1)}, directly accelerating team velocity and product reliability.`,
      };
    }
    return {
      original: orig,
      improved: `Architected and delivered ${orig.charAt(0).toLowerCase() + orig.slice(1).replace(/^(worked on|responsible for|helped with)\s+/i, "")}, improving efficiency by ~25% across key workflows.`,
    };
  });

  if (rewrites.length === 0) {
    rewrites.push({
      original: "Responsible for building web features and fixing bugs.",
      improved:
        "Engineered 12+ full-stack product features in React and Node.js, reducing production bug rate by 30%.",
    });
  }

  const tier =
    atsScore >= 85
      ? "Excellent"
      : atsScore >= 70
      ? "Strong"
      : atsScore >= 55
      ? "Fair"
      : "Needs Work";

  return {
    atsScore,
    breakdown: {
      keywords: keywordsScore,
      formatting: formattingScore,
      impact: impactScore,
      completeness: completenessScore,
    },
    matchedKeywords: matchedKeywords.slice(0, 12),
    missingKeywords: missingKeywords.slice(0, 10),
    strengths,
    recommendations,
    rewrites,
    summary: `${tier} ATS readiness (${atsScore}/100) for ${targetRole || "General"} roles. ${
      matchedKeywords.length
    } target keywords matched${
      missingKeywords.length > 0 ? ` and ${missingKeywords.length} gaps identified` : ""
    }.`,
    engine: "ats-heuristic",
  };
}

async function tryOpenAIAnalysis(
  resumeText: string,
  targetRole: string,
  jobDescription: string
): Promise<AnalysisResult | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              'You are an expert ATS resume analyzer. Return strict JSON with keys: atsScore (0-100), breakdown ({keywords, formatting, impact, completeness} 0-100), matchedKeywords (string[]), missingKeywords (string[]), strengths (string[]), recommendations (string[]), rewrites ([{original, improved}]), summary (string).',
          },
          {
            role: "user",
            content: `Target Role: ${targetRole || "General"}\nJob Description: ${
              jobDescription || "Not provided"
            }\n\nResume:\n${resumeText.slice(0, 8000)}`,
          },
        ],
        temperature: 0.3,
      }),
    });

    if (!response.ok) return null;
    const json = (await response.json()) as any;
    const content = json.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content);
    return {
      ...parsed,
      engine: "openai",
    };
  } catch {
    return null;
  }
}

const analyzeResume = async (req: AuthRequest, res: Response) => {
  try {
    const targetRole = (req.body?.targetRole || "Software Engineer").toString().trim();
    const jobDescription = (req.body?.jobDescription || "").toString().trim();
    let resumeText = (req.body?.resumeText || "").toString().trim();
    let fileName = "Pasted Resume";

    if (req.file) {
      fileName = req.file.originalname;
      const extracted = extractTextFromBuffer(
        req.file.buffer,
        req.file.mimetype,
        req.file.originalname
      );
      if (extracted.length > 0) {
        resumeText = extracted;
      }
    }

    if (!resumeText || resumeText.length < 30) {
      return res.status(400).json({
        success: false,
        message:
          "Could not extract enough resume text. Please upload a .txt/.md/text-based .pdf file or paste your resume content directly.",
      });
    }

    const aiResult = await tryOpenAIAnalysis(resumeText, targetRole, jobDescription);
    const analysis =
      aiResult || runHeuristicAnalysis(resumeText, targetRole, jobDescription);

    if (req.user?.id) {
      try {
        await ResumeAnalysis.create({
          userId: req.user.id,
          fileName,
          targetRole,
          ...analysis,
        });
      } catch {
        // Non-fatal if DB write fails
      }
    }

    return res.status(200).json({
      success: true,
      fileName,
      targetRole,
      analysis,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Failed to analyze resume. Please try again.",
    });
  }
};

const getHistory = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }
    const history = await ResumeAnalysis.find({ userId: req.user.id })
      .sort({ createdAt: -1 })
      .limit(15)
      .lean();

    return res.status(200).json({
      success: true,
      history,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to load analysis history.",
    });
  }
};

const deleteHistoryItem = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user?.id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }
    const deleted = await ResumeAnalysis.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    });
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Analysis record not found.",
      });
    }
    return res.status(200).json({
      success: true,
      message: "Analysis deleted.",
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to delete analysis record.",
    });
  }
};

export default {
  analyzeResume,
  getHistory,
  deleteHistoryItem,
};
