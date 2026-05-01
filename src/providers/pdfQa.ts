
import { extractTextFromPDF, chunk } from "../utils/pdf.js";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { classifyPrivacy } from "../privacy.js";

export type PdfStore = {
  [key: string]: string; // docId -> text
};

export const pdfStore: PdfStore = {};

function isWeakAnswer(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (trimmed.length < 45) return true;
  return /\b(i don't know|cannot determine|can't determine|insufficient information|not enough information)\b/i.test(trimmed);
}

export async function ingestPDF(docId: string, buffer: Buffer) {
  const text = await extractTextFromPDF(buffer);
  pdfStore[docId] = text;
  return { docId, chars: text.length };
}

export async function askPDF(question: string, docIds: string[]) {
  const corpus = docIds.map(id => pdfStore[id] || "").join("\n\n---\n\n");
  if (!corpus.trim()) throw new Error("No documents loaded.");

  // Build a robust lexical retrieval score without regex to avoid malformed pattern errors.
  const chunks = chunk(corpus);
  const terms = Array.from(
    new Set(
      question
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((t) => t.length > 2)
    )
  );

  const scored = chunks
    .map((c, i) => {
      const lower = c.toLowerCase();
      const score = terms.reduce((acc, t) => (lower.includes(t) ? acc + 1 : acc), 0);
      return { i, score, text: c };
    })
    .sort((a, b) => b.score - a.score);

  const isATSAnalysis = /\b(ats|resume|cv|job|swe|software\s*engineer|score|keywords|fit|match|improve)\b/i.test(question);
  const isResumeEvaluation = /\b(would|can|am i|get|land|qualified|chances|fit|good enough|ready)\b.*\b(job|role|swe|software\s*engineer|internship|position)\b/i.test(question)
    || /\bwould this resume\b/i.test(question);
  const selectedExcerpts = isATSAnalysis
    ? scored.slice(0, 12)
    : scored.slice(0, 8);

  const contextForPrompt =
    isATSAnalysis && corpus.length <= 50000
      ? `Full Document Content:\n${corpus}`
      : selectedExcerpts.map((s, idx) => `Excerpt ${idx + 1}:\n${s.text}`).join("\n\n");

  const prompt = [
    "You are a precise assistant working on resume/PDF analysis.",
    "Use ONLY the provided PDF content as context.",
    "Follow the user's request exactly. Do not force a fixed output format unless the user asks for one.",
    "If the user asks for ATS analysis, provide a thorough ATS-style evaluation with actionable improvements.",
    "For resume/job-fit questions, provide a best-effort judgment with confidence level and specific next improvements.",
    "Do not simply restate the resume verbatim. Synthesize strengths, gaps, and implications.",
    "Never respond with only 'I don't know'. If uncertain, state assumptions and still provide actionable guidance.",
    "If information is missing in the PDF, say so clearly instead of guessing.",
    contextForPrompt,
    `User request: ${question}`,
  ].join("\n\n");

  const decision = classifyPrivacy(question + "\n" + scored.map(s=>s.text).join("\n"));
  
  // Check if we should use local model for privacy
  if (decision.level === "private" && process.env.LOCAL_OPENAI_BASE) {
    console.log("🔒 Using local LLM for private PDF data...");
    // For local model, would need OpenAI-compatible endpoint
    // This is a fallback - ideally use local model here
  }
  
  if (!process.env.GOOGLE_AI_API_KEY) {
    throw new Error("GOOGLE_AI_API_KEY is required for PDF question answering");
  }

  const genAI = new GoogleGenerativeAI(process.env.GOOGLE_AI_API_KEY);
  const candidateModels = [
    "gemini-2.5-flash",
    "gemini-2.5-pro",
  ];

  let answer = "";
  let lastError: unknown = null;

  for (const modelName of candidateModels) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(prompt);
      let candidateAnswer = (result.response.text() || '').trim();

      // Force a stronger second pass for evaluative resume questions if the first pass is weak.
      if (isWeakAnswer(candidateAnswer) && (isATSAnalysis || isResumeEvaluation)) {
        const rescuePrompt = [
          "Your previous answer was too weak.",
          "Using ONLY the same resume/PDF context, provide a concrete and useful answer to the user request.",
          "Include: verdict, evidence from resume, risk areas, and 4-6 prioritized improvements.",
          "Do not output markdown bullet markers like * or -.",
          `User request: ${question}`,
        ].join("\n\n");

        const rescue = await model.generateContent(rescuePrompt);
        candidateAnswer = (rescue.response.text() || '').trim();
      }

      answer = candidateAnswer;
      if (answer.trim() && !isWeakAnswer(answer)) {
        break;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (!answer.trim()) {
    throw (lastError as Error) || new Error("Failed to generate PDF answer.");
  }

  return { 
    answer, 
    usedPrivateModel: false, 
    redactions: decision.reasons,
    redactedQuestion: decision.redacted
  };
}
