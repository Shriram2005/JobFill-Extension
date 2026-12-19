// rules.js — local, zero-cost matching between a form field's label and a
// value from the user's profile. This runs BEFORE any API call; only
// fields that fail every rule here get sent to Gemini.

function jobfillGetLatest(list) {
  if (!Array.isArray(list) || list.length === 0) return {};
  // Prefer an entry whose duration says "Present"; otherwise the first one
  // (profiles conventionally list most-recent first).
  const present = list.find(
    (item) => typeof item.duration === "string" && /present/i.test(item.duration)
  );
  return present || list[0];
}

function jobfillNormalizeText(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[*:\(\)\[\]_#\?]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function jobfillBuildRules(profile) {
  if (!profile || typeof profile !== "object") return [];
  const personal = profile.personal_info || {};
  const nameParts = String(personal.name || "").trim().split(/\s+/);
  const firstName = personal.first_name || nameParts[0] || "";
  const lastName = personal.last_name || nameParts.slice(1).join(" ") || "";
  const latestExperience = jobfillGetLatest(profile.experience);
  const latestEducation = jobfillGetLatest(profile.education);
  const techSkills = (profile.skills && profile.skills.technologies) || [];
  const coreSkills = (profile.skills && profile.skills.core_competencies) || [];

  // Parse location components
  const locParts = String(personal.location || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const city = personal.city || (locParts.length > 0 ? locParts[0] : "");
  const state = personal.state || (locParts.length > 2 ? locParts[1] : (locParts.length === 2 ? locParts[1] : ""));
  const country = personal.country || (locParts.length >= 3 ? locParts[locParts.length - 1] : "");

  // Extract clean 4-digit graduation year
  const gradYearMatches = String(latestEducation.duration || "").match(/\b(19\d\d|20\d\d)\b/g);
  const gradYear = personal.graduation_year || (gradYearMatches ? gradYearMatches[gradYearMatches.length - 1] : latestEducation.duration || "");

  const phone = personal.phone || personal.mobile || personal.tel || personal.contact || profile.phone || "";
  const linkedin = personal.linkedin || personal.linkedin_url || profile.linkedin || "";
  const github = personal.github || personal.github_url || profile.github || "";
  const portfolio = personal.website || personal.portfolio || personal.portfolio_url || "";
  const workAuth = personal.work_authorization ?? "";
  const sponsorship = personal.sponsorship_required ?? "";
  const noticePeriod = personal.notice_period ?? "";

  return [
    // Names
    {
      patterns: [/first\s*name|given\s*name|^fname$|legalnamesection[\s_]*firstname/i],
      get: () => firstName,
    },
    {
      patterns: [/last\s*name|family\s*name|surname|^lname$|legalnamesection[\s_]*lastname/i],
      get: () => lastName,
    },
    {
      patterns: [/full\s*name|^name$|your\s*name|applicant\s*name|candidate\s*name|legal\s*name/i],
      get: () => personal.name || `${firstName} ${lastName}`.trim(),
    },
    {
      patterns: [/preferred\s*name|nickname|goes\s*by/i],
      get: () => personal.preferred_name || firstName,
    },

    // Contact
    {
      patterns: [/e-?mail|email\s*address/i],
      get: () => personal.email,
    },
    {
      patterns: [/^(?!.*(?:code|extension)).*(?:phone|mobile|\bcell\b|telephone|contact\s*number)/i],
      get: () => phone,
    },

    // Social & Links
    {
      patterns: [/linkedin|linked-in|linkedin\s*profile|linkedin\s*url/i],
      get: () => linkedin,
    },
    {
      patterns: [/github|git-hub|github\s*profile|github\s*url/i],
      get: () => github,
    },
    {
      patterns: [/portfolio|personal\s*site|personal\s*website|personal\s*url|homepage/i],
      get: () => portfolio,
    },
    {
      patterns: [/twitter|x\s*handle|x\s*profile/i],
      get: () => personal.twitter || "",
    },

    // Location & Address
    {
      patterns: [/^city$|current\s*city|addresssection[\s_]*city/i],
      get: () => city,
    },
    {
      patterns: [/^state$|^province$|^region$|state\s*\/\s*province|addresssection[\s_]*countryregion/i],
      get: () => state,
    },
    {
      patterns: [/^country$|country\s*of\s*residence|addresssection[\s_]*country/i],
      get: () => country,
    },
    {
      patterns: [/zip(\s*code)?|postal(\s*code)?|pincode|postcode|addresssection[\s_]*postalcode/i],
      get: () => personal.zip || personal.postal_code || "",
    },
    {
      patterns: [/address\s*(?:line\s*)?2|apartment|suite\s*number/i],
      get: () => personal.address2 || "",
    },
    {
      patterns: [/^address(?:\s*line\s*1)?$|street\s*address|residential\s*address|addresssection[\s_]*addressline1/i],
      get: () => personal.address || "",
    },
    {
      patterns: [/current\s*location|based\s*in|^location$|where\s*are\s*you\s*located/i],
      get: () => personal.location,
    },

    // Professional Headline & Summary
    {
      patterns: [/current\s*title|headline|professional\s*title|desired\s*title/i],
      get: () => personal.title,
    },
    {
      patterns: [/summary|about\s*you|^bio$|profile\s*summary|professional\s*summary|objective/i],
      get: () => profile.summary,
    },
    {
      patterns: [/years?\s*of\s*experience|total\s*experience|experience\s*years/i],
      get: () => profile.stats && profile.stats.years_experience,
    },

    // Current / Latest Job Experience
    {
      patterns: [/current\s*(employer|company)|company\s*name|most\s*recent\s*employer|latest\s*company/i],
      get: () => latestExperience.company,
    },
    {
      patterns: [/current\s*(role|position|job\s*title)|most\s*recent\s*(role|title)|latest\s*role/i],
      get: () => latestExperience.role,
    },

    // Skills
    {
      patterns: [/skills|technologies|tech\s*stack|programming\s*languages|key\s*skills/i],
      get: () => {
        const combined = [...techSkills, ...coreSkills];
        return combined.filter(Boolean).join(", ");
      },
    },

    // Education
    {
      patterns: [/degree|qualification|highest\s*degree|level\s*of\s*education/i],
      get: () => latestEducation.degree,
    },
    {
      patterns: [/major|field\s*of\s*study|discipline|area\s*of\s*study/i],
      get: () => latestEducation.field_of_study || latestEducation.major || latestEducation.degree,
    },
    {
      patterns: [/university|college|institution|school\s*name/i],
      get: () => latestEducation.institution,
    },
    {
      patterns: [/graduation\s*year|year\s*of\s*passing|graduation\s*date|grad\s*year/i],
      get: () => gradYear,
    },
    {
      patterns: [/\bcgpa\b|\bgpa\b|\bpercentage\b|academic\s*grade/i],
      get: () => latestEducation.grade,
    },

    // Work Authorization & Logistics
    {
      patterns: [/authorized\s*to\s*work|legally\s*authorized|eligible\s*to\s*work|work\s*authorization/i],
      get: () => workAuth,
    },
    {
      patterns: [/require\s*sponsorship|visa\s*sponsorship|sponsorship\s*now\s*or\s*in\s*the\s*future/i],
      get: () => sponsorship,
    },
    {
      patterns: [/notice\s*period|availability|how\s*soon\s*can\s*you\s*start|earliest\s*start\s*date/i],
      get: () => noticePeriod,
    },
    {
      patterns: [/willing(ness)?\s*to\s*relocate|open\s*to\s*relocat|relocat/i],
      get: () => personal.willing_to_relocate ?? "",
    },
    {
      patterns: [/remote\s*work|work\s*remotely|comfortable\s*working\s*remotely|hybrid\s*work/i],
      get: () => personal.remote_preference ?? "",
    },
    {
      patterns: [/start\s*date|available\s*from|earliest\s*date/i],
      get: () => personal.start_date ?? "",
    },

    // Demographics & Diversity (EEO)
    {
      patterns: [/^gender$|^sex$|gender\s*identity/i],
      get: () => personal.gender ?? "",
    },
    {
      patterns: [/pronoun/i],
      get: () => personal.pronouns || "",
    },
    {
      patterns: [/veteran\s*status|protected\s*veteran|military\s*status|armed\s*forces/i],
      get: () => personal.veteran_status ?? "",
    },
    {
      patterns: [/disability\s*status|physical\s*or\s*mental\s*impairment|individual\s*with\s*a\s*disability/i],
      get: () => personal.disability_status ?? "",
    },
    // Specific Hispanic / Latino Yes-No Question (Workday / Taleo EEO)
    {
      patterns: [/hispanic\s*(or|\/)\s*latino|are\s*you\s*hispanic/i],
      get: () => personal.hispanic_latino ?? "",
    },
    // General Race / Ethnicity Selection
    {
      patterns: [/race|ethnicity|demographic/i],
      get: () => personal.race_ethnicity ?? "",
    },
    {
      patterns: [/how\s*did\s*you\s*hear|source|referral\s*source|found\s*out\s*about\s*this/i],
      get: () => personal.job_source ?? "",
    },
    // Common ATS Screening Questions
    {
      patterns: [/country\s*code|dial(ing)?\s*code|phone\s*code/i],
      get: () => {
        const m = String(phone).match(/^\+(\d{1,3})(?=[\s(-])/);
        return m ? `+${m[1]}` : (personal.phone_country_code || "");
      },
    },
  ];
}

var JOBFILL_RULE_ELIGIBLE_TYPES = new Set([
  "text",
  "email",
  "tel",
  "url",
  "search",
  "number",
  "date",
  "month",
  "textarea-short",
  "textarea-long",
  "select",
  "radio",
  "checkbox",
]);

// Map HTML5 autocomplete attributes to profile extraction
function jobfillMatchAutocomplete(field, profile) {
  if (!field || !profile) return null;
  const ac = (field.autocomplete || "").toLowerCase().trim().split(/\s+/).filter(token => token !== "webauthn").pop();
  if (!ac) return null;

  const personal = profile.personal_info || {};
  const nameParts = String(personal.name || "").trim().split(/\s+/);
  const latestExperience = jobfillGetLatest(profile.experience);

  const locParts = String(personal.location || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const city = personal.city || (locParts.length > 0 ? locParts[0] : "");
  const state = personal.state || (locParts.length > 2 ? locParts[1] : (locParts.length === 2 ? locParts[1] : ""));
  const country = personal.country || (locParts.length >= 3 ? locParts[locParts.length - 1] : "");

  switch (ac) {
    case "additional-name":
      return personal.middle_name || "";
    case "bday":
      return personal.date_of_birth || "";
    case "given-name":
      return personal.first_name || nameParts[0] || "";
    case "family-name":
      return personal.last_name || nameParts.slice(1).join(" ") || "";
    case "name":
      return personal.name || "";
    case "nickname":
      return personal.preferred_name || nameParts[0] || "";
    case "email":
      return personal.email || "";
    case "tel":
    case "tel-national":
      return personal.phone || personal.mobile || personal.tel || "";
    case "tel-country-code":
      const m = String(personal.phone || "").match(/^\+(\d{1,3})(?=[\s(-])/);
      return m ? `+${m[1]}` : (personal.phone_country_code || "");
    case "url":
      return personal.website || personal.portfolio || "";
    case "organization":
      return latestExperience.company || "";
    case "organization-title":
      return latestExperience.role || "";
    case "address-level2":
      return city;
    case "address-level1":
      return state;
    case "country":
      return personal.country_code || (/^[a-z]{2}$/i.test(country) ? country : "");
    case "country-name":
      return country;
    case "postal-code":
      return personal.zip || personal.postal_code || "";
    case "street-address":
    case "address-line1":
      return personal.address || "";
    case "address-line2":
      return personal.address2 || "";
    case "sex":
      return personal.gender ?? "";
    default:
      return null;
  }
}

function jobfillMatchField(field, profile, compiledRules) {
  if (!field || !profile) return null;
  if (!JOBFILL_RULE_ELIGIBLE_TYPES.has(field.matchType)) return null;

  // 1. Try HTML5 autocomplete first
  const acValue = jobfillMatchAutocomplete(field, profile);
  if (acValue !== null && acValue !== undefined && String(acValue).trim() !== "") {
    return String(acValue);
  }

  // 2. Try normalized text pattern rules against label, then placeholder, then name/id
  const rules = compiledRules || jobfillBuildRules(profile);
  const rawTexts = [
    (field.label || "").trim(),
    (field.placeholder || "").trim(),
    (field.name || "").trim(),
    (field.elementId || field.id || "").replace(/^jobfill-\d+$/, "").trim()
  ].filter(Boolean);

  for (const rawText of rawTexts) {
    const normalized = jobfillNormalizeText(rawText);
    for (const rule of rules) {
      if (rule.patterns.some((re) => re.test(rawText) || re.test(normalized))) {
        const value = rule.get();
        if (value !== undefined && value !== null && String(value).trim() !== "") {
          return String(value);
        }
      }
    }
  }

  return null;
}

/**
 * Intelligent dropdown option matching.
 * Compares candidate profile attributes against an array of dropdown option texts.
 */
function jobfillMatchSelectOption(field, profile, compiledRules) {
  if (!field || !profile || !Array.isArray(field.options) || field.options.length === 0) {
    return null;
  }

  const targetVal = jobfillMatchField({ ...field, matchType: "text" }, profile, compiledRules);
  if (!targetVal || String(targetVal).trim() === "") return null;

  const targetStr = String(targetVal).trim();
  const targetLower = targetStr.toLowerCase();

  const clean = (s) => String(s || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

  // 1. Exact string match (case-insensitive)
  let found = field.options.find((opt) => opt.trim().toLowerCase() === targetLower);
  if (found) return found;

  // 2. Alphanumeric normalized match
  const targetClean = clean(targetStr);
  found = targetClean && field.options.find((opt) => clean(opt) === targetClean);
  if (found) return found;

  // 3. Boolean / Authorization / Sponsorship / Status synonyms
  const isYesTarget =
    /^(yes|true|y|1)$/i.test(targetStr) ||
    /authorized|eligible|citizen|permanent\s*resident/i.test(targetStr);
  const isNoTarget =
    /^(no|false|n|0)$/i.test(targetStr) ||
    /\b(?:not (?:authorized|eligible|required)|unauthorized|ineligible|no sponsorship)\b/i.test(targetStr);

  if (isYesTarget && !isNoTarget) {
    found = field.options.find((opt) => {
      const oLower = opt.toLowerCase().trim();
      return (
        /^(yes|true|y|1)$/i.test(oLower) ||
        oLower.startsWith("yes") ||
        (!/\b(?:not|never|unauthorized|ineligible)\b/.test(oLower) && /\b(?:authorized|eligible)\b/.test(oLower)) ||
        oLower.includes("citizen") ||
        oLower.includes("permanent resident")
      );
    });
    if (found) return found;
  }

  if (isNoTarget) {
    found = field.options.find((opt) => {
      const oLower = opt.toLowerCase().trim();
      return (
        /^(no|false|n|0)$/i.test(oLower) ||
        oLower.startsWith("no") ||
        oLower.includes("not require") ||
        oLower.includes("will not require") ||
        oLower.includes("no sponsorship")
      );
    });
    if (found) return found;
  }

  // 4. Gender / Demographic synonyms
  if (/^male$/i.test(targetStr)) {
    found = field.options.find((opt) => /^(male|man|he\/him)$/i.test(opt.trim()));
    if (found) return found;
  }
  if (/^female$/i.test(targetStr)) {
    found = field.options.find((opt) => /^(female|woman|she\/her)$/i.test(opt.trim()));
    if (found) return found;
  }
  if (/not.*veteran/i.test(targetStr)) {
    found = field.options.find(
      (opt) =>
        /not\s*(a\s*)?(protected\s*)?veteran|^no$/i.test(opt.trim()) ||
        opt.toLowerCase().includes("not a protected veteran") ||
        opt.toLowerCase().includes("not a veteran")
    );
    if (found) return found;
  }
  if (/no.*disability/i.test(targetStr)) {
    found = field.options.find(
      (opt) =>
        /no.*disability|^no$/i.test(opt.trim()) ||
        opt.toLowerCase().includes("don't have a disability") ||
        opt.toLowerCase().includes("do not have a disability")
    );
    if (found) return found;
  }

  // 5. Degree / Education level synonyms
  if (/\b(b\.?s\.?|b\.?a\.?|b\.?tech|b\.?e\.?|bachelor)\b/i.test(targetStr)) {
    found = field.options.find((opt) => /bachelor/i.test(opt));
    if (found) return found;
  }
  if (/\b(m\.?s\.?|m\.?a\.?|m\.?tech|mba|master)\b/i.test(targetStr)) {
    found = field.options.find((opt) => /master/i.test(opt));
    if (found) return found;
  }
  if (/\b(ph\.?d\.?|doctor|doctorate)\b/i.test(targetStr)) {
    found = field.options.find((opt) => /doctor|ph\.?d/i.test(opt));
    if (found) return found;
  }
  if (/\b(associate)\b/i.test(targetStr)) {
    found = field.options.find((opt) => /associate/i.test(opt));
    if (found) return found;
  }

  // 6. Dial Code matching (e.g. "+91" matching "India (+91)" or "+91 (India)")
  if (/^\+\d+/.test(targetStr)) {
    found = field.options.find((opt) => opt.includes(targetStr));
    if (found) return found;
  }

  // Accept a partial label only if it identifies a single option.
  if (targetLower.length >= 3) {
    const partial = field.options.filter((opt) => {
      const oLower = opt.toLowerCase().trim();
      if (/^(select|choose|please select|--|none$)/i.test(oLower)) return false;
      return oLower.length >= 3 && (oLower.includes(targetLower) || targetLower.includes(oLower));
    });
    if (partial.length === 1) return partial[0];
  }

  return null;
}

/**
 * Intelligent radio button group matching.
 * Matches a question and group of radio options to the best choice.
 */
function jobfillMatchRadioGroup(field, profile, compiledRules) {
  if (!field || !profile || !Array.isArray(field.options) || field.options.length === 0) {
    return null;
  }

  const questionLabel = field.groupQuestion || field.label || "";
  const targetVal = jobfillMatchField(
    { ...field, label: questionLabel, matchType: "text" },
    profile, compiledRules
  );
  if (!targetVal || String(targetVal).trim() === "") return null;

  const targetStr = String(targetVal).trim();
  const targetLower = targetStr.toLowerCase();

  const isYesTarget =
    /^(yes|true|y|1)$/i.test(targetStr) ||
    /authorized|eligible|citizen|permanent\s*resident/i.test(targetStr);
  const isNoTarget =
    /^(no|false|n|0)$/i.test(targetStr) ||
    /\b(?:not (?:authorized|eligible|required)|unauthorized|ineligible|no sponsorship)\b/i.test(targetStr);

  for (const opt of field.options) {
    const optLabel = String(opt.label || "").trim().toLowerCase();
    const optVal = String(opt.value || "").trim().toLowerCase();

    if (isYesTarget && !isNoTarget) {
      if (
        /^(yes|true|y|1|agree|authorized)$/i.test(optVal) ||
        /^(yes|true|y|1|agree|authorized)$/i.test(optLabel) ||
        optLabel.startsWith("yes") ||
        (!/\bnot\b/.test(optLabel) && /\bauthorized\b/.test(optLabel))
      ) {
        return opt;
      }
    } else if (isNoTarget) {
      if (
        /^(no|false|n|0|disagree)$/i.test(optVal) ||
        /^(no|false|n|0|disagree)$/i.test(optLabel) ||
        optLabel.startsWith("no") ||
        optLabel.includes("not require") ||
        optLabel.includes("do not require")
      ) {
        return opt;
      }
    } else {
      if (
        optLabel === targetLower ||
        optVal === targetLower ||
        (targetLower.length >= 3 && (optLabel.includes(targetLower) || targetLower.includes(optLabel)))
      ) {
        return opt;
      }
    }
  }

  return null;
}

/**
 * Formats dates for standard HTML5 date and month inputs.
 */
function jobfillFormatDate(val, matchType) {
  if (!val) return "";
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return matchType === "month" ? s.slice(0, 7) : s;
  }
  if (/^\d{4}-\d{2}$/.test(s)) {
    return matchType === "date" ? `${s}-01` : s;
  }
  if (/^\d{4}$/.test(s)) {
    return matchType === "month" ? `${s}-05` : `${s}-05-01`;
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return matchType === "month" ? `${yyyy}-${mm}` : `${yyyy}-${mm}-${dd}`;
  }
  return s;
}

// ---------- Shared Local Memory Matching (Zero-Cost, Used by content.js, background.js, memory.js) ----------

var JOBFILL_STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "was", "were", "be", "been", "being",
  "in", "on", "at", "to", "for", "of", "with", "by", "from", "up",
  "about", "into", "over", "after", "your", "you", "my", "me", "our",
  "we", "us", "this", "that", "these", "those", "and", "or", "but",
  "if", "what", "which", "who", "whom", "how", "when", "where", "why",
  "please", "enter", "select", "choose", "provide", "optional", "required"
]);

var JOBFILL_SENSITIVE_FIELD_PATTERNS = [
  /pass(word|code)?/i,
  /ssn|social\s*security/i,
  /pin\b/i,
  /cvv|cvc|security\s*code/i,
  /credit\s*card|debit\s*card|card\s*number/i,
  /bank\s*account|routing\s*number|iban/i,
  /driver'?s?\s*license|passport/i,
  /secret/i,
];

function jobfillIsSensitiveFieldLabel(labelOrName) {
  const text = String(labelOrName || "").toLowerCase();
  return JOBFILL_SENSITIVE_FIELD_PATTERNS.some((pattern) => pattern.test(text));
}

function jobfillNormalizeQuestionKey(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[*:?!]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

function jobfillTokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !JOBFILL_STOP_WORDS.has(w));
}

/**
 * Calculates relevance score between candidate question and memory question.
 * Returns score > 0 only if there is meaningful overlap or phrase match.
 */
function jobfillCalculateQuestionSimilarity(queryTokens, queryText, memoryQuestion) {
  const memLower = String(memoryQuestion || "").toLowerCase();
  const memTokens = jobfillTokenize(memLower);
  if (memTokens.length === 0 || queryTokens.length === 0) return 0;

  // Exact phrase match
  if (queryText.includes(memLower) || memLower.includes(queryText)) {
    return 10.0;
  }

  // Token intersection
  const querySet = new Set(queryTokens);
  let intersection = 0;
  for (const t of memTokens) {
    if (querySet.has(t)) intersection++;
  }

  // Jaccard similarity
  const unionSize = new Set([...queryTokens, ...memTokens]).size;
  const jaccard = unionSize > 0 ? intersection / unionSize : 0;

  // Score weighted by overlap
  return intersection * 2.0 + jaccard * 5.0;
}

function jobfillHasNegationMismatch(a, b) {
  const negRe = /\b(?:not|never|don'?t|do\s+not|cannot|can'?t|without|no\s+longer)\b/i;
  return negRe.test(String(a || "")) !== negRe.test(String(b || ""));
}

/**
 * Computes the best matching saved answer entry for a question string.
 * Returns { question, data, score, jaccard, exact, isLocalSafe } or null.
 */
function jobfillFindBestMemoryEntry(query, memory) {
  if (!query || !memory || typeof memory !== "object") return null;
  const normQuery = jobfillNormalizeQuestionKey(query);
  if (!normQuery || jobfillIsSensitiveFieldLabel(query)) return null;

  const entries = Object.entries(memory).filter(
    ([q, data]) => q && data && typeof data.answer === "string" && data.answer.trim() !== ""
  );
  if (entries.length === 0) return null;

  const queryLower = normQuery;
  const queryTokens = jobfillTokenize(queryLower);
  const querySet = new Set(queryTokens);

  let best = null;
  for (const [memQuestion, data] of entries) {
    const normMem = jobfillNormalizeQuestionKey(memQuestion);
    if (!normMem) continue;
    if (jobfillHasNegationMismatch(normQuery, normMem)) continue;

    const exact = normMem === queryLower;
    const memTokens = jobfillTokenize(normMem);
    let intersection = 0;
    for (const t of memTokens) {
      if (querySet.has(t)) intersection++;
    }
    const unionSize = new Set([...queryTokens, ...memTokens]).size;
    const jaccard = unionSize > 0 ? intersection / unionSize : 0;

    const score = exact
      ? 100.0
      : jobfillCalculateQuestionSimilarity(queryTokens, queryLower, memQuestion);

    // High-precision guard for local auto-fill (no LLM verification)
    const isLocalSafe =
      exact ||
      (queryTokens.length >= 2 && memTokens.length >= 2 && jaccard >= 0.6 && intersection >= 2);

    const candidate = {
      question: memQuestion,
      data,
      answer: data.answer.trim(),
      score,
      jaccard,
      exact,
      isLocalSafe,
    };

    if (
      !best ||
      (candidate.isLocalSafe && !best.isLocalSafe) ||
      (candidate.isLocalSafe === best.isLocalSafe &&
        (candidate.score > best.score ||
          (candidate.score === best.score && candidate.jaccard > best.jaccard)))
    ) {
      best = candidate;
    }
  }

  return best && best.score > 0 ? best : null;
}

/**
 * Matches a scanned form field against USER_MEMORY locally BEFORE calling Gemini.
 * Strict precision: only returns a match when confident and compatible with the field widget.
 * Returns { question, answer, option?, score, exact } or null.
 */
function jobfillMatchMemory(field, memory) {
  if (!field || !memory || typeof memory !== "object") return null;
  if (!JOBFILL_RULE_ELIGIBLE_TYPES.has(field.matchType) && field.matchType !== "radio-group" && field.matchType !== "combobox") {
    return null;
  }

  const candidateLabels = [
    field.groupQuestion,
    field.label,
    field.rawLabel,
    field.placeholder,
    field.name,
  ]
    .map((s) => String(s || "").trim())
    .filter(Boolean);

  if (candidateLabels.length === 0) return null;
  if (candidateLabels.some((lbl) => jobfillIsSensitiveFieldLabel(lbl))) return null;

  let bestMatch = null;
  for (const label of candidateLabels) {
    const match = jobfillFindBestMemoryEntry(label, memory);
    if (!match || !match.isLocalSafe) continue;
    if (!bestMatch || match.score > bestMatch.score) {
      bestMatch = match;
    }
    if (bestMatch.exact) break;
  }

  if (!bestMatch) return null;
  const rawAnswer = bestMatch.answer;
  const ansLower = rawAnswer.toLowerCase();
  const clean = (s) =>
    String(s || "")
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
  const ansClean = clean(rawAnswer);

  if (field.matchType === "radio-group") {
    if (!Array.isArray(field.options) || field.options.length === 0) return null;
    const isYes = /^(yes|true|y|1)$/i.test(rawAnswer);
    const isNo = /^(no|false|n|0)$/i.test(rawAnswer);
    const matchedOpt = field.options.find((opt) => {
      const optLabel = String(opt.label || "").trim().toLowerCase();
      const optVal = String(opt.value || "").trim().toLowerCase();
      if (isYes) return /^(yes|true|y|1)$/i.test(optVal) || /^(yes|true|y|1)$/i.test(optLabel) || optLabel.startsWith("yes");
      if (isNo) return /^(no|false|n|0)$/i.test(optVal) || /^(no|false|n|0)$/i.test(optLabel) || optLabel.startsWith("no");
      return optLabel === ansLower || optVal === ansLower || (ansClean && clean(optLabel) === ansClean);
    });
    if (!matchedOpt) return null;
    return {
      question: bestMatch.question,
      answer: rawAnswer,
      option: matchedOpt,
      score: bestMatch.score,
      exact: bestMatch.exact,
    };
  }

  if (field.matchType === "select" || field.matchType === "combobox") {
    if (Array.isArray(field.options) && field.options.length > 0) {
      const exactOpt = field.options.find((opt) => String(opt).trim().toLowerCase() === ansLower);
      const normOpt = !exactOpt && ansClean
        ? field.options.find((opt) => clean(opt) === ansClean)
        : null;
      const chosen = exactOpt || normOpt;
      if (!chosen) return null;
      return {
        question: bestMatch.question,
        answer: String(chosen),
        score: bestMatch.score,
        exact: bestMatch.exact,
      };
    }
    if (field.matchType === "select") return null;
  }

  if (field.matchType === "checkbox") {
    if (!/^(yes|true|y|1|agree)$/i.test(rawAnswer)) return null;
    return {
      question: bestMatch.question,
      answer: "yes",
      score: bestMatch.score,
      exact: bestMatch.exact,
    };
  }

  if (field.matchType === "date" || field.matchType === "month") {
    const formatted = jobfillFormatDate(rawAnswer, field.matchType);
    if (!formatted || (field.matchType === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(formatted)) || (field.matchType === "month" && !/^\d{4}-\d{2}$/.test(formatted))) {
      return null;
    }
    return {
      question: bestMatch.question,
      answer: formatted,
      score: bestMatch.score,
      exact: bestMatch.exact,
    };
  }

  if (field.maxLength && field.maxLength > 0 && rawAnswer.length > field.maxLength) {
    return null;
  }

  return {
    question: bestMatch.question,
    answer: rawAnswer,
    score: bestMatch.score,
    exact: bestMatch.exact,
  };
}

// Support Node.js testing environment if imported
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    jobfillGetLatest,
    jobfillNormalizeText,
    jobfillBuildRules,
    jobfillMatchAutocomplete,
    jobfillMatchField,
    jobfillMatchSelectOption,
    jobfillMatchRadioGroup,
    jobfillFormatDate,
    JOBFILL_RULE_ELIGIBLE_TYPES,
    JOBFILL_STOP_WORDS,
    jobfillIsSensitiveFieldLabel,
    jobfillNormalizeQuestionKey,
    jobfillTokenize,
    jobfillCalculateQuestionSimilarity,
    jobfillFindBestMemoryEntry,
    jobfillMatchMemory,
  };
}

