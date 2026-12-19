// background.js — Central service worker for JobFill API calls and background tasks.
// Holds the API key securely (chrome.storage.local) and passes it strictly via HTTP headers.

if (typeof importScripts !== "undefined") {
  importScripts("constants.js", "rules.js");
  try {
    importScripts("config.js");
  } catch (e) {
    // config.js is optional (credentials can also be configured via options page)
  }
} else if (typeof require !== "undefined") {
  global.JOBFILL_DEFAULTS = require("./constants.js");
  var _jobfillRules = require("./rules.js");
}

if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onMessage) {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "mapFields") {
    handleMapFields(message.fields, message.profile)
      .then((mapping) => sendResponse({ mapping }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "writeAnswer") {
    handleWriteAnswer(message.question, message.profile, message.jobContext)
      .then((answer) => sendResponse({ answer }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "generateCoverLetter") {
    handleGenerateCoverLetter(message.data)
      .then((result) => sendResponse({ result }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "parseResumeToProfile") {
    handleParseResumeToProfile({
      resumeText: message.resumeText,
      resumeFile: message.resumeFile,
    })
      .then((extractedProfile) => sendResponse({ profile: extractedProfile }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "testApiKey") {
    handleTestApiKey({
      apiKey: message.apiKey,
      model: message.model,
    })
      .then((info) => sendResponse({ ok: true, modelUsed: info.modelUsed }))
      .catch((err) => sendResponse({ ok: false, error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "chooseResume") {
    handleChooseResume(message.jobContext)
      .then((resumeData) => sendResponse({ resumeData }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "logApplication") {
    queueTrackerWrite(() => handleLogApplication(message.application))
      .then((saved) => sendResponse({ ok: true, application: saved }))
      .catch((err) => sendResponse({ ok: false, error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "getApplications") {
    handleGetApplications()
      .then((apps) => sendResponse({ applications: apps }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "deleteApplication") {
    queueTrackerWrite(() => handleDeleteApplication(message.id))
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "memoryUpdated") {
    sendResponse({ ok: true });
    return true;
  }
  if (message.action === "getMemoryStats") {
    handleGetMemoryStats()
      .then((stats) => sendResponse(stats))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "deleteMemoryEntry") {
    handleDeleteMemoryEntry(message.question)
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  if (message.action === "clearMemory") {
    handleClearMemory()
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ error: sanitizeErrorMessage(err.message) }));
    return true;
  }
  });
}

async function getConfig() {
  const keys = JOBFILL_DEFAULTS.STORAGE_KEYS;
  const stored = await chrome.storage.local.get([
    keys.API_KEY,
    keys.MAPPING_MODEL,
    keys.WRITING_MODEL,
  ]);
  const envKey = typeof CONFIG !== "undefined" && CONFIG.GEMINI_API_KEY ? CONFIG.GEMINI_API_KEY : "";
  return {
    apiKey: stored[keys.API_KEY] || envKey,
    mappingModel: stored[keys.MAPPING_MODEL] || JOBFILL_DEFAULTS.MAPPING_MODEL,
    writingModel: stored[keys.WRITING_MODEL] || JOBFILL_DEFAULTS.WRITING_MODEL,
  };
}

/**
 * Executes a call to the Gemini API securely.
 * Sends the API key via the "x-goog-api-key" header to avoid exposing keys in URL query params.
 */
async function callGemini({ model, system, userText = "", parts = null, maxTokens, isJson = false, returnMeta = false, apiKeyOverride = "" }) {
  const { apiKey: storedApiKey } = await getConfig();
  const apiKey = (apiKeyOverride && String(apiKeyOverride).trim()) || storedApiKey;
  if (!apiKey) {
    throw new Error("No Gemini API key set. Open JobFill settings to configure your key.");
  }

  // Secure URL without query parameters
  const url = `${JOBFILL_DEFAULTS.API_URL}/${model}:generateContent`;

  const generationConfig = { maxOutputTokens: maxTokens };
  if (isJson) {
    generationConfig.responseMimeType = "application/json";
  }

  const userParts = Array.isArray(parts) && parts.length > 0 ? parts : [{ text: userText }];

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: userParts }],
      generationConfig,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${sanitizeErrorMessage(text)}`);
  }

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  const text = candidate?.content?.parts?.[0]?.text || "";
  if (returnMeta) {
    return {
      text,
      finishReason: candidate?.finishReason || "STOP",
    };
  }
  return text;
}

function sanitizeErrorMessage(msg) {
  return String(msg || "")
    .replace(/key=[a-zA-Z0-9_\-]+/gi, "key=[REDACTED]")
    .replace(/AIza[a-zA-Z0-9_\-]+/g, "[REDACTED_API_KEY]")
    .slice(0, 300);
}

/**
 * Minimizes candidate profile payload sent to the AI model.
 * Removes sensitive fields, unnecessary credentials, or empty values.
 */
function minimizeProfileForAI(profile) {
  if (!profile || typeof profile !== "object") return {};
  const personal = { ...(profile.personal_info || {}) };

  // Strip sensitive PII that an AI never needs for field matching
  delete personal.password;
  delete personal.ssn;
  delete personal.sin;
  delete personal.pin;
  delete personal.bank_account;
  delete personal.credit_card;

  return {
    personal_info: personal,
    summary: profile.summary || "",
    skills: profile.skills || {},
    experience: (profile.experience || []).slice(0, 4).map((e) => ({
      role: e.role,
      company: e.company,
      duration: e.duration,
      location: e.location,
      key_achievements: (e.key_achievements || []).slice(0, 3),
      technologies_used: e.technologies_used || [],
    })),
    education: (profile.education || []).slice(0, 2).map((ed) => ({
      institution: ed.institution,
      degree: ed.degree,
      duration: ed.duration,
      grade: ed.grade,
      field_of_study: ed.field_of_study || "",
    })),
    stats: profile.stats || {},
  };
}

/**
 * Validates AI-generated mapping responses before returning to content script.
 * Enforces valid field IDs, exact or closest dropdown options, and length limits.
 */
function validateFieldMapping(rawMapping, fields) {
  if (!rawMapping || typeof rawMapping !== "object") return {};
  const fieldMap = new Map(fields.map((f) => [f.id, f]));
  const validated = {};

  for (const [id, value] of Object.entries(rawMapping)) {
    const field = fieldMap.get(id);
    if (!field) continue; // Reject unknown field IDs

    if (value === null || value === undefined) {
      validated[id] = JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN;
      continue;
    }

    const valStr = String(value).trim();
    if (valStr.includes(JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN) || valStr === "") {
      validated[id] = JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN;
      continue;
    }

    // Dropdown / Select / Combobox validation
    if ((field.matchType === "select" || field.matchType === "combobox") && Array.isArray(field.options) && field.options.length > 0) {
      const targetLower = valStr.toLowerCase();
      const matchedOption = field.options.find(opt => opt.trim().toLowerCase() === targetLower);
      if (matchedOption) {
        validated[id] = matchedOption;
      } else {
        // Can't validate option safely — flag for user manual choice
        validated[id] = JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN;
      }
      continue;
    }

    // Radio / Radio Group / Checkbox validation
    if (field.matchType === "radio" || field.matchType === "radio-group" || field.matchType === "checkbox") {
      const lower = valStr.toLowerCase();
      if (/^(yes|true|1|y)$/i.test(lower)) {
        validated[id] = "yes";
      } else if (/^(no|false|0|n)$/i.test(lower)) {
        validated[id] = "no";
      } else if (Array.isArray(field.options)) {
        const matched = field.options.find((o) => {
          const optText = typeof o === "string" ? o : o.label || o.value || "";
          return optText.trim().toLowerCase() === lower || String(o.value || "").trim().toLowerCase() === lower;
        });
        validated[id] = matched ? (typeof matched === "string" ? matched : matched.label || matched.value) : JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN;
      } else {
        validated[id] = valStr;
      }
      continue;
    }

    // Text length limits
    if (field.maxLength && field.maxLength > 0 && valStr.length > field.maxLength) {
      validated[id] = valStr.slice(0, field.maxLength);
      continue;
    }

    validated[id] = valStr;
  }

  return validated;
}

async function handleMapFields(fields, profile) {
  const { mappingModel } = await getConfig();

  // Fetch user memory for RAG-based learning
  const memory = await getUserMemory();
  const memoryContext = formatMemoryForPrompt(memory, fields);
  const sanitizedProfile = minimizeProfileForAI(profile);

  const system = [
    "You are an assistant accurately filling out a job application form on behalf of a candidate.",
    "You will receive a JSON array of form fields (id, label, placeholder, matchType, options)",
    "and the candidate's verified profile as JSON.",
    "",
    "IMPORTANT: You also have access to 'Past Answers' — verified answers previously given by the user.",
    "If a form field question matches or is conceptually similar to a question in 'Past Answers',",
    "PRIORITIZE using that past answer over guessing from the profile.",
    "",
    "Return ONLY a single JSON object mapping each field's id to the best value.",
    "Rules:",
    "- For 'select' fields, the value MUST be chosen from the given field.options list, copied exactly.",
    "- For 'radio'/'checkbox' fields, respond with \"yes\" or \"no\" or the matching option text.",
    "- NEVER invent facts (employers, dates, degrees, skills, work authorization, salary) not present in profile or Past Answers.",
    `- If a field cannot be confidently and honestly answered from the given profile, set its value to "${JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN}".`,
    "- Output raw JSON only. No markdown fences, no text outside the object.",
  ].join("\n");

  const userText = JSON.stringify({
    fields,
    profile: sanitizedProfile,
    pastAnswers: memoryContext,
  });

  const raw = await callGemini({
    model: mappingModel,
    system,
    userText,
    maxTokens: JOBFILL_DEFAULTS.MAPPING_MAX_TOKENS,
    isJson: true,
  });

  const parsed = jobfillParseJsonLoose(raw);
  return validateFieldMapping(parsed, fields);
}

async function handleWriteAnswer(question, profile, jobContext) {
  const { writingModel } = await getConfig();

  const memory = await getUserMemory();
  const memoryContext = formatMemoryForPrompt(memory, question);
  const sanitizedProfile = minimizeProfileForAI(profile);

  const system = [
    "You are drafting one concise, tailored answer to a job application question on behalf of a candidate,",
    "using ONLY the facts in the candidate's profile JSON below. Do not fabricate employers,",
    "projects, dates, or skills that are not present in the profile.",
    "",
    "IMPORTANT: If this question matches a question in 'Past Answers', use that past answer as your primary source.",
    "",
    "Keep the tone professional, first person, and concise — match the answer's length to what the question asks.",
    `If the candidate's profile genuinely does not support an answer, return exactly "${JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN}".`,
  ].join("\n");

  const userText = JSON.stringify({
    question,
    jobDescription: jobContext,
    profile: sanitizedProfile,
    pastAnswers: memoryContext,
  });

  const answer = await callGemini({
    model: writingModel,
    system,
    userText,
    maxTokens: JOBFILL_DEFAULTS.WRITING_MAX_TOKENS,
  });

  return answer.trim();
}

/**
 * AI Cover Letter and Application Answer Generator
 */
async function handleGenerateCoverLetter({ mode, company, role, jobDescription, tone, length, customPrompt, profile, notes, draft, wordLimit }) {
  const { writingModel } = await getConfig();
  const sanitizedProfile = minimizeProfileForAI(profile);

  const lengthInstructions = {
    short: "Keep it under 150 words. Punchy, focused, and immediately impactful.",
    medium: "Target around 250-300 words. Use a structure appropriate to the task.",
    detailed: "Target around 400-450 words. Develop the example with relevant detail."
  }[length || "medium"] || "Target around 250-300 words.";

  const toneInstructions = {
    professional: "Polished, courteous, and authoritative.",
    enthusiastic: "High energy, passionate about the mission, and engaging.",
    confident: "Direct, results-oriented, emphasizing proven business impact.",
    concise: "No fluff, straight to the point, data and skills driven."
  }[tone || "professional"] || "Polished and professional.";

  const tasks = {
    question: "Answer the specific application question directly. Lead with the answer and substantiate it with a relevant example.",
    story: "Create an interview practice story with Situation, Task, Action and Result sections. Use only documented details. For missing facts insert a short bracketed question.",
    revise: "Edit the supplied draft in the candidate's voice. Preserve its meaning, cut vague claims, and flag unsupported claims in brackets.",
    cover_letter: "Write a short tailored cover letter linking a requirement to a concrete example from the profile."
  };
  const system = [tasks[mode] || tasks.question,
    "Use only the profile and candidate notes as evidence about the person. Never invent metrics or employers. Return only the editable draft.",
    toneInstructions, Number.isInteger(wordLimit) && wordLimit >= 20 && wordLimit <= 600 ? "Maximum " + wordLimit + " words." : lengthInstructions].join("\n");
  const userText = JSON.stringify({ company, role, jobDescription, question: customPrompt, candidateNotes: notes, existingDraft: draft, candidateProfile: sanitizedProfile });

  const raw = await callGemini({
    model: writingModel,
    system,
    userText,
    maxTokens: 1200,
  });

  return raw.trim();
}

/**
 * Resume Parser: extracts structured profile JSON from raw resume text or PDF file
 */
async function handleParseResumeToProfile(input) {
  const resumeText = typeof input === "string" ? input : (input && input.resumeText) || "";
  const resumeFile = typeof input === "object" && input ? input.resumeFile : null;
  const hasFile = Boolean(resumeFile && resumeFile.data && resumeFile.mimeType);

  if (!hasFile && (!resumeText || resumeText.trim().length < 50)) {
    throw new Error("Please upload a resume file or paste at least 50 characters of resume text.");
  }

  const { writingModel } = await getConfig();

  const system = [
    "You are a resume parsing assistant.",
    "Extract all candidate information from the provided resume into a clean JSON structure matching this schema:",
    "{",
    '  "personal_info": { "name": "", "title": "", "email": "", "phone": "", "location": "", "address": "", "city": "", "state": "", "country": "", "zip": "", "linkedin": "", "github": "", "website": "", "telegram": "" },',
    '  "summary": "",',
    '  "skills": { "core_competencies": ["..."], "technologies": ["..."] },',
    '  "experience": [ { "role": "", "company": "", "duration": "", "location": "", "key_achievements": ["..."], "technologies_used": ["..."] } ],',
    '  "education": [ { "institution": "", "degree": "", "duration": "", "grade": "", "field_of_study": "", "location": "" } ],',
    '  "projects": [ { "title": "", "description": "", "link": "", "technologies": ["..."] } ],',
    '  "stats": { "years_experience": "", "projects_completed": "" }',
    "}",
    "Rules:",
    "- Extract only information explicitly mentioned in the resume.",
    "- Leave unknown fields as empty string or empty array.",
    "- Output raw JSON only. No markdown fences, no explanatory text.",
  ].join("\n");

  const parts = [];
  if (hasFile) {
    parts.push({
      inline_data: {
        mime_type: resumeFile.mimeType,
        data: resumeFile.data,
      },
    });
    parts.push({
      text: resumeText.trim()
        ? `Parse the attached resume file and additional context:\n${resumeText.slice(0, 8000)}`
        : "Parse the attached resume file into the requested JSON schema.",
    });
  } else {
    parts.push({ text: resumeText.slice(0, 24000) });
  }

  const { text: raw, finishReason } = await callGemini({
    model: writingModel,
    system,
    parts,
    maxTokens: 4096,
    isJson: true,
    returnMeta: true,
  });

  if (finishReason === "MAX_TOKENS") {
    throw new Error(
      "Resume extraction was truncated because the resume is very long. Try pasting key sections or using a model with higher output capacity."
    );
  }

  const parsed = jobfillParseJsonLoose(raw, true);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed) || Object.keys(parsed).length === 0) {
    throw new Error("Could not extract structured fields from this resume. Please check the content and try again.");
  }

  return parsed;
}

async function handleTestApiKey(options = {}) {
  const config = await getConfig();
  const modelToUse =
    (options && typeof options.model === "string" && options.model.trim()) ||
    config.mappingModel ||
    JOBFILL_DEFAULTS.MAPPING_MODEL;
  const apiKeyOverride =
    options && typeof options.apiKey === "string" && options.apiKey.trim()
      ? options.apiKey.trim()
      : "";

  await callGemini({
    model: modelToUse,
    system: "Reply with exactly one word: ok",
    userText: "ping",
    maxTokens: 10,
    apiKeyOverride,
  });

  return { modelUsed: modelToUse };
}

function jobfillParseJsonLoose(raw, throwOnError = false) {
  const match = String(raw).match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const trimmed = match ? match[1].trim() : String(raw).trim();
  try {
    return JSON.parse(trimmed);
  } catch (err) {
    console.error("JobFill: failed to parse model JSON:", trimmed);
    if (throwOnError) {
      throw new Error("AI returned invalid or incomplete JSON. Please try again.");
    }
    return {};
  }
}

/**
 * Returns the highest-ranked stored file and the evidence for its recommendation.
 */
async function handleChooseResume(jobContext) {
  const { [JOBFILL_DEFAULTS.STORAGE_KEYS.RESUMES]: resumes } = await chrome.storage.local.get(
    JOBFILL_DEFAULTS.STORAGE_KEYS.RESUMES
  );
  if (!resumes || resumes.length === 0) return null;

  const ranked = rankResumes(resumes, jobContext);
  return { ...ranked[0].resume, explanation: ranked[0].explanation };
}

// Rank saved files for the attachment suggestion.
function rankResumes(resumes, context) {
  const tokens = value => String(value || "").normalize("NFKC").toLowerCase()
    .replace(/front[ -]end/g, "frontend").replace(/back[ -]end/g, "backend")
    .match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu)?.map(word => word.replace(/\.+$/, "")) || [];
  const posting = " " + tokens(context).join(" ") + " ";
  const contains = term => posting.includes(" " + term + " ");
  const generic = new Set(["resume", "cv", "pdf", "the", "and", "for", "senior", "junior"]);
  const ranked = resumes.map(resume => {
    const role = [...new Set(tokens(resume.role).filter(t => !generic.has(t)))];
    const filename = tokens(String(resume.filename || "").replace(/\.pdf$/i, "")).filter(t => !generic.has(t) && !role.includes(t));
    const skills = [...new Set((Array.isArray(resume.skills) ? resume.skills : []).map(s => tokens(s).join(" ")).filter(Boolean))];
    const hits = [...role, ...skills].filter(contains);
    const score = role.filter(contains).length * 3 + skills.filter(contains).length * 2 + filename.filter(contains).length;
    return { resume, score, explanation: hits.length ? "Posting mentions " + [...new Set(hits)].join(", ") + "." :
      score ? "Matched words in the filename." : "No matching role or skill found. Check the file before attaching." };
  }).sort((a, b) => b.score - a.score);
  if (ranked.length === 1) ranked[0].explanation = "Only saved resume. " + ranked[0].explanation;
  else if (ranked[0] && ranked[0].score === ranked[1].score) ranked[0].explanation = "Tied with another resume. " + ranked[0].explanation;
  return ranked;
}

// ---------- Continual Learning & Memory Retrieval ----------

async function getUserMemory() {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.USER_MEMORY;
  const { [key]: memory } = await chrome.storage.local.get(key);
  return memory || {};
}

function _getRuleHelper(name) {
  if (typeof globalThis !== "undefined" && typeof globalThis[name] === "function") {
    return globalThis[name];
  }
  if (typeof _jobfillRules !== "undefined" && _jobfillRules && typeof _jobfillRules[name] === "function") {
    return _jobfillRules[name];
  }
  return null;
}

function jobfillTokenize(text) {
  const fn = _getRuleHelper("jobfillTokenize");
  if (fn) return fn(text);
  return String(text || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 1);
}

/**
 * Calculates relevance score between candidate question and memory question.
 * Returns score > 0 only if there is meaningful overlap or phrase match.
 */
function calculateQuestionSimilarity(queryTokens, queryText, memoryQuestion) {
  const fn = _getRuleHelper("jobfillCalculateQuestionSimilarity");
  if (fn) return fn(queryTokens, queryText, memoryQuestion);
  return 0;
}

/**
 * Formats memory for AI prompt (RAG approach).
 * STRICT: Only includes entries that meet the relevance threshold.
 * If no relevant memory is found, returns a notice rather than injecting arbitrary past answers.
 */
function formatMemoryForPrompt(memory, queryOrFields) {
  const entries = Object.entries(memory);
  if (entries.length === 0) {
    return "No past answers available.";
  }

  let queryTokens = [];
  let queryText = "";
  if (typeof queryOrFields === "string") {
    queryText = queryOrFields.toLowerCase();
    queryTokens = jobfillTokenize(queryText);
  } else if (Array.isArray(queryOrFields)) {
    queryText = queryOrFields
      .map((f) => `${f.label || ""} ${f.placeholder || ""}`)
      .join(" ")
      .toLowerCase();
    queryTokens = jobfillTokenize(queryText);
  }

  // Minimum threshold required for an answer to be considered relevant
  const RELEVANCE_THRESHOLD = 3.0;

  const matches = [];
  for (const [question, data] of entries) {
    const score = calculateQuestionSimilarity(queryTokens, queryText, question);
    if (score >= RELEVANCE_THRESHOLD) {
      matches.push({ question, data, score });
    }
  }

  // If no relevant memories meet threshold, DO NOT inject unrelated recent entries!
  if (matches.length === 0) {
    return "No directly relevant past answers found for these questions.";
  }

  matches.sort((a, b) => b.score - a.score);
  return matches
    .slice(0, 10)
    .map(({ question, data }) => `Q: ${question}\nA: ${data.answer}`)
    .join("\n\n");
}

async function handleGetMemoryStats() {
  const memory = await getUserMemory();
  const entries = Object.entries(memory);

  return {
    totalEntries: entries.length,
    oldestEntry: entries.length > 0
      ? entries.reduce((oldest, [_, data]) =>
          new Date(data.lastUsed) < new Date(oldest) ? data.lastUsed : oldest,
          entries[0][1].lastUsed
        )
      : null,
    newestEntry: entries.length > 0
      ? entries.reduce((newest, [_, data]) =>
          new Date(data.lastUsed) > new Date(newest) ? data.lastUsed : newest,
          entries[0][1].lastUsed
        )
      : null,
  };
}

async function handleDeleteMemoryEntry(question) {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.USER_MEMORY;
  const memory = await getUserMemory();
  if (memory[question]) {
    delete memory[question];
    await chrome.storage.local.set({ [key]: memory });
  }
}

async function handleClearMemory() {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.USER_MEMORY;
  await chrome.storage.local.set({ [key]: {} });
}

// ---------- Application Tracker Functions ----------

let trackerWrite = Promise.resolve();
function queueTrackerWrite(write) {
  const pending = trackerWrite.then(write);
  trackerWrite = pending.catch(() => {});
  return pending;
}

function normalizeJobUrl(rawUrl) {
  const str = String(rawUrl || "").trim();
  if (!str) return "";
  try {
    const parsed = new URL(str);
    const trackingParams = [
      "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
      "gh_src", "lever-source", "ref", "source", "trk", "fbclid", "gclid", "mc_cid", "mc_eid",
    ];
    for (const p of trackingParams) parsed.searchParams.delete(p);
    parsed.searchParams.sort();
    const host = parsed.hostname.replace(/^www\./i, "");
    const cleanPath = parsed.pathname.replace(/\/(apply|application)\/?$/i, "").replace(/\/+$/, "") || "/";
    return `${parsed.protocol}//${host}${parsed.port ? `:${parsed.port}` : ""}${cleanPath}${parsed.search}`.toLowerCase();
  } catch {
    return str.replace(/\/+$/, "").toLowerCase();
  }
}

function extractUrlHost(rawUrl) {
  try {
    return new URL(String(rawUrl || "")).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function isSameDay(a, b) {
  if (!a || !b) return false;
  return String(a).slice(0, 10) === String(b).slice(0, 10);
}

async function handleLogApplication(app) {
  if (!app || typeof app !== "object") throw new Error("Invalid application data");
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.APPLICATIONS;
  const { [key]: existing } = await chrome.storage.local.get(key);
  const list = Array.isArray(existing) ? existing : [];

  const normUrl = normalizeJobUrl(app.jobUrl);
  const incomingHost = extractUrlHost(app.jobUrl);
  const normCompany = String(app.company || "").trim().toLowerCase();
  const normRole = String(app.role || "").trim().toLowerCase();
  const incomingDate = app.appliedDate || new Date().toISOString();
  const isSpecificCompany = Boolean(normCompany && normCompany !== "unknown company" && !normCompany.startsWith("company from "));
  const isSpecificRole = Boolean(normRole && normRole !== "job application");

  let previous = null;
  if (app.id) {
    previous = list.find((item) => String(item.id) === String(app.id));
  }
  if (!previous && normUrl) {
    previous = list.find((item) => normalizeJobUrl(item.jobUrl) === normUrl);
  }
  if (!previous && isSpecificCompany && isSpecificRole) {
    previous = list.find((item) => {
      const sameCompany = String(item.company || "").trim().toLowerCase() === normCompany;
      const sameRole = String(item.role || "").trim().toLowerCase() === normRole;
      if (!sameCompany || !sameRole) return false;
      const itemHost = extractUrlHost(item.jobUrl);
      return isSameDay(item.appliedDate, incomingDate) || (incomingHost && itemHost && incomingHost === itemHost);
    });
  }

  const isExplicitUpdate = Boolean(app.id && previous);
  const record = {
    ...previous,
    id: (previous && previous.id) || app.id || crypto.randomUUID(),
    company: isExplicitUpdate ? (app.company || previous.company || "Unknown Company") : ((previous && previous.company && previous.company !== "Unknown Company" && !/^Company from /i.test(previous.company) ? previous.company : app.company) || "Unknown Company"),
    role: isExplicitUpdate ? (app.role || previous.role || "Job Application") : ((previous && previous.role && previous.role !== "Job Application" ? previous.role : app.role) || "Job Application"),
    jobUrl: (isExplicitUpdate ? app.jobUrl : (app.jobUrl || (previous && previous.jobUrl))) || "",
    appliedDate: isExplicitUpdate ? (app.appliedDate || previous.appliedDate || incomingDate) : ((previous && previous.appliedDate) || incomingDate),
    status: isExplicitUpdate ? (app.status || previous.status || "Draft") : ((previous && previous.status) || app.status || "Draft"),
    selectedResume: app.selectedResume || (previous && previous.selectedResume) || "",
    salary: isExplicitUpdate ? (app.salary ?? previous.salary ?? "") : ((previous && previous.salary) || app.salary || ""),
    notes: isExplicitUpdate ? (app.notes ?? previous.notes ?? "") : ((previous && previous.notes) || app.notes || ""),
    followUpDate: isExplicitUpdate ? (app.followUpDate ?? previous.followUpDate ?? "") : ((previous && previous.followUpDate) || app.followUpDate || ""),
    lastUpdated: new Date().toISOString(),
  };

  const idx = list.findIndex((a) => String(a.id) === String(record.id));
  if (idx >= 0) {
    list[idx] = record;
  } else {
    list.unshift(record);
  }

  const trimmed = list.slice(0, JOBFILL_DEFAULTS.MAX_APPLICATIONS || 1000);
  await chrome.storage.local.set({ [key]: trimmed });
  return record;
}

async function handleGetApplications() {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.APPLICATIONS;
  const { [key]: existing } = await chrome.storage.local.get(key);
  return Array.isArray(existing) ? existing : [];
}

async function handleDeleteApplication(id) {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.APPLICATIONS;
  const { [key]: existing } = await chrome.storage.local.get(key);
  const list = Array.isArray(existing) ? existing : [];
  const filtered = list.filter((a) => String(a.id) !== String(id));
  await chrome.storage.local.set({ [key]: filtered });
}

// Extension Installation & First-Run Welcome Handler
if (typeof chrome !== "undefined" && chrome.runtime && chrome.runtime.onInstalled) {
  chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === "install") {
      chrome.tabs.create({ url: chrome.runtime.getURL("options.html") });
    }
  });
}

// Global Keyboard Shortcut Listener
if (typeof chrome !== "undefined" && chrome.commands && chrome.commands.onCommand) {
  chrome.commands.onCommand.addListener(async (command) => {
    if (command === "fill_application") {
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab || !tab.id) return;

        const isOwnExtension = Boolean(
          tab.url && chrome.runtime && chrome.runtime.getURL && tab.url.startsWith(chrome.runtime.getURL(""))
        );
        const isSandbox = isOwnExtension || /sandbox\.html/i.test(tab.url || "");

        if (isSandbox) {
          try {
            await chrome.tabs.sendMessage(tab.id, { action: "jobfillRun" });
          } catch (_) {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id, allFrames: true },
              files: ["constants.js", "rules.js", "content.js"],
            });
          }
        } else if (/^https?:\/\//i.test(tab.url || "")) {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id, allFrames: true },
            files: ["constants.js", "rules.js", "content.js"],
          });
        }
      } catch (err) {
        console.error("JobFill shortcut error:", err);
      }
    }
  });
}

// Support Node.js testing environment if imported
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    jobfillTokenize,
    calculateQuestionSimilarity,
    formatMemoryForPrompt,
    validateFieldMapping,
    minimizeProfileForAI,
    sanitizeErrorMessage,
    jobfillParseJsonLoose,
    handleParseResumeToProfile,
    handleTestApiKey,
    rankResumes,
    normalizeJobUrl,
    handleLogApplication,
  };
}
