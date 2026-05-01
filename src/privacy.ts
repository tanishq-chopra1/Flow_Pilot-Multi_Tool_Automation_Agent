

export type PrivacyLevel = "private" | "public" | "mixed";

export interface PrivacyDecision {
  level: PrivacyLevel;
  redacted: string;
  reasons: string[];
}

//  Extremely simple heuristic privacy guard.
//  Detects obvious PII and secrets
//  Redacts before passing to networked APIs
//  Chooses local vs public model

export function classifyPrivacy(input: string): PrivacyDecision {
  const reasons: string[] = [];
  let redacted = input;

  const patterns: Array<[RegExp, string, string]> = [
    [/sk-[A-Za-z0-9-_]{20,}/g, "[REDACTED_API_KEY]", "Looks like an API key"],
    [/\d{3}-\d{2}-\d{4}/g, "[REDACTED_SSN]", "Possible SSN"],
    [/\d{13,19}/g, "[REDACTED_CARD]", "Possible credit card"],
    [/\d{5}-\d{5}-\d{5}/g, "[REDACTED_LICENSE]", "Possible license"],
    [/[\w\.-]+@[\w\.-]+\.\w{2,}/g, "[REDACTED_EMAIL]", "Email address"],
    [/(?:\+?\d{1,3})?[-. (]*\d{3}[-. )]*\d{3}[-. ]*\d{4}/g, "[REDACTED_PHONE]", "Phone number"],
    [/\d{1,5}\s+\w+(?:\s+\w+){0,4}/g, "[REDACTED_ADDRESS]", "Potential street address"]
  ];

  for (const [re, token, reason] of patterns) {
    if (re.test(redacted)) {
      redacted = redacted.replace(re, token);
      reasons.push(reason);
    }
  }

  const level: PrivacyLevel = reasons.length > 0 ? "private" : "public";
  return { level, redacted, reasons };
}

export function modelFor(decision: PrivacyDecision): { baseURL?: string; model: string } {
  if (decision.level === "private") {
    return {
      baseURL: process.env.LOCAL_OPENAI_BASE,
      model: process.env.LOCAL_OPENAI_MODEL || "local-llama"
    };
  }
  return {
    model: process.env.OPENAI_MODEL || "gpt-4o-mini"
  };
}
