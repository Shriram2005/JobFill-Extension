// tests/jobfill.test.js — Automated test suite for JobFill core logic

const assert = require("assert");

// Load modules under test
const rules = require("../rules.js");
const background = require("../background.js");

console.log("==========================================");
console.log(" Running JobFill Comprehensive Test Suite");
console.log("==========================================");

let passed = 0;
let total = 0;

function it(desc, fn) {
  total++;
  try {
    fn();
    console.log(`  ✓ ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${desc}`);
    console.error(`    ${err.message}`);
  }
}

// Mock Candidate Profile
const mockProfile = {
  personal_info: {
    name: "Alex Morgan",
    first_name: "Alex",
    last_name: "Morgan",
    title: "Senior Software Engineer",
    email: "alex.morgan@example.com",
    phone: "+1 555-0192",
    location: "San Francisco, CA, USA",
    city: "San Francisco",
    state: "California",
    country: "United States",
    zip: "94105",
    linkedin: "https://linkedin.com/in/alexmorgan-dev",
    github: "https://github.com/alexmorgan-dev",
    website: "https://alexmorgan.dev",
    work_authorization: "Authorized to work in US without sponsorship",
    sponsorship_required: "No",
    notice_period: "2 weeks",
    willing_to_relocate: "Yes",
    gender: "Non-Binary",
    pronouns: "They/Them",
    veteran_status: "I am not a protected veteran",
    disability_status: "No, I do not have a disability",
    race_ethnicity: "Two or more races",
    job_source: "LinkedIn",
  },
  summary: "Experienced software engineer specializing in scalable web systems.",
  stats: {
    years_experience: "5+",
    projects_completed: "20+",
  },
  skills: {
    technologies: ["React", "TypeScript", "Node.js", "PostgreSQL"],
    core_competencies: ["Clean Architecture", "API Design"],
  },
  experience: [
    {
      company: "Apex Cloud Systems",
      role: "Senior Frontend Developer",
      duration: "2023 - Present",
    },
    {
      company: "Nexus Interactive",
      role: "Full Stack Engineer",
      duration: "2021 - 2023",
    },
  ],
  education: [
    {
      institution: "UC Berkeley",
      degree: "B.S. in Computer Science",
      duration: "2017 - 2021",
      grade: "3.8 GPA",
      field_of_study: "Computer Science",
    },
  ],
};

// 1. Text Normalization Tests
it("should normalize field labels by stripping asterisks and punctuation", () => {
  const norm1 = rules.jobfillNormalizeText("First Name *:");
  assert.strictEqual(norm1, "first name");

  const norm2 = rules.jobfillNormalizeText("LinkedIn Profile URL [Optional]?");
  assert.strictEqual(norm2, "linkedin profile url optional");
});

// 2. Local Rule Matching Tests
it("should match first name, last name, and full name locally", () => {
  const f1 = { id: "f1", matchType: "text", label: "First Name *" };
  assert.strictEqual(rules.jobfillMatchField(f1, mockProfile), "Alex");

  const f2 = { id: "f2", matchType: "text", label: "Last Name" };
  assert.strictEqual(rules.jobfillMatchField(f2, mockProfile), "Morgan");

  const f3 = { id: "f3", matchType: "text", label: "Legal Full Name" };
  assert.strictEqual(rules.jobfillMatchField(f3, mockProfile), "Alex Morgan");
});

it("should match contact info and links locally", () => {
  const emailField = { id: "f4", matchType: "email", label: "Email Address" };
  assert.strictEqual(rules.jobfillMatchField(emailField, mockProfile), "alex.morgan@example.com");

  const phoneField = { id: "f5", matchType: "tel", label: "Mobile Phone" };
  assert.strictEqual(rules.jobfillMatchField(phoneField, mockProfile), "+1 555-0192");

  const linkedInField = { id: "f6", matchType: "url", label: "LinkedIn URL" };
  assert.strictEqual(rules.jobfillMatchField(linkedInField, mockProfile), "https://linkedin.com/in/alexmorgan-dev");

  const githubField = { id: "f7", matchType: "url", label: "GitHub Profile" };
  assert.strictEqual(rules.jobfillMatchField(githubField, mockProfile), "https://github.com/alexmorgan-dev");
});

it("should match education details (degree, institution, grad year, GPA)", () => {
  const deg = { id: "f8", matchType: "text", label: "Highest Degree Completed" };
  assert.strictEqual(rules.jobfillMatchField(deg, mockProfile), "B.S. in Computer Science");

  const school = { id: "f9", matchType: "text", label: "University / School Name" };
  assert.strictEqual(rules.jobfillMatchField(school, mockProfile), "UC Berkeley");

  const grad = { id: "f10", matchType: "text", label: "Graduation Year" };
  assert.strictEqual(rules.jobfillMatchField(grad, mockProfile), "2021");

  const gpa = { id: "f11", matchType: "text", label: "Cumulative GPA" };
  assert.strictEqual(rules.jobfillMatchField(gpa, mockProfile), "3.8 GPA");
});

it("should match current company and title from most recent experience", () => {
  const comp = { id: "f12", matchType: "text", label: "Current Employer / Company Name" };
  assert.strictEqual(rules.jobfillMatchField(comp, mockProfile), "Apex Cloud Systems");

  const title = { id: "f13", matchType: "text", label: "Current Job Title" };
  assert.strictEqual(rules.jobfillMatchField(title, mockProfile), "Senior Frontend Developer");
});

it("should match HTML5 autocomplete tokens directly", () => {
  const acEmail = { id: "f14", matchType: "email", autocomplete: "email", label: "Some custom label" };
  assert.strictEqual(rules.jobfillMatchField(acEmail, mockProfile), "alex.morgan@example.com");

  const acGiven = { id: "f15", matchType: "text", autocomplete: "given-name", label: "" };
  assert.strictEqual(rules.jobfillMatchField(acGiven, mockProfile), "Alex");

  const acFamily = { id: "f16", matchType: "text", autocomplete: "family-name", label: "" };
  assert.strictEqual(rules.jobfillMatchField(acFamily, mockProfile), "Morgan");
});

// 3. Memory Retrieval & Relevance Threshold Tests
it("should score relevant memory questions above threshold and return formatted Q&A", () => {
  const sampleMemory = {
    "what are your salary expectations": {
      answer: "$140,000 - $160,000 base salary",
      lastUsed: "2026-10-10T10:00:00Z",
    },
    "are you willing to relocate to san francisco": {
      answer: "Yes, I am already based in San Francisco.",
      lastUsed: "2026-10-11T10:00:00Z",
    },
  };

  const formatted = background.formatMemoryForPrompt(sampleMemory, "What is your target salary or compensation?");
  assert(formatted.includes("$140,000 - $160,000"), "Should contain the relevant salary answer");
});

it("should NOT inject unrelated memory answers when no relevant match exists", () => {
  const sampleMemory = {
    "what are your salary expectations": {
      answer: "$140,000 base",
      lastUsed: "2026-10-10T10:00:00Z",
    },
  };

  const formatted = background.formatMemoryForPrompt(sampleMemory, "Do you hold a valid commercial drivers license?");
  assert(
    formatted.includes("No directly relevant past answers"),
    "Should not include irrelevant past answers"
  );
  assert(!formatted.includes("$140,000"), "Should not leak unrelated salary answers");
});

// 4. AI Response Validation Tests
it("should validate and enforce dropdown select options in AI field mapping", () => {
  const fields = [
    {
      id: "sel1",
      matchType: "select",
      options: ["Full-time", "Part-time", "Contract"],
    },
    {
      id: "txt1",
      matchType: "text",
      maxLength: 10,
    },
  ];

  const rawMapping = {
    sel1: "full-time", // Case difference
    txt1: "This is a very long string that exceeds 10 characters",
    unknownField: "Malicious or invalid response",
  };

  const validated = background.validateFieldMapping(rawMapping, fields);

  assert.strictEqual(validated.sel1, "Full-time", "Should match exact case from options");
  assert.strictEqual(validated.txt1, "This is a ", "Should enforce maxLength 10");
  assert.strictEqual(validated.unknownField, undefined, "Should reject unrequested field IDs");
});

// 5. Data Minimization & Security Tests
it("should strip sensitive credentials from candidate profile before sending to AI", () => {
  const profileWithSecrets = {
    ...mockProfile,
    personal_info: {
      ...mockProfile.personal_info,
      password: "SuperSecretPassword123",
      ssn: "123-45-6789",
      credit_card: "4111111111111111",
    },
  };

  const minimized = background.minimizeProfileForAI(profileWithSecrets);
  assert.strictEqual(minimized.personal_info.password, undefined);
  assert.strictEqual(minimized.personal_info.ssn, undefined);
  assert.strictEqual(minimized.personal_info.credit_card, undefined);
  assert.strictEqual(minimized.personal_info.name, "Alex Morgan");
});

it("should sanitize error messages to prevent API key leaks", () => {
  const rawErr = "Failed to query URL https://generativelanguage.googleapis.com?key=AIzaSyA1234567890XYZ with status 400";
  const sanitized = background.sanitizeErrorMessage(rawErr);
  assert(!sanitized.includes("AIzaSyA1234567890XYZ"), "Must redact API key");
  assert(sanitized.includes("[REDACTED_API_KEY]") || sanitized.includes("[REDACTED]"), "Must show redacted placeholder");
});

// 6. Work Authorization, Sponsorship & Notice Period Tests
it("should match work authorization, sponsorship, and notice period", () => {
  const authField = { id: "f20", matchType: "text", label: "Are you authorized to work in the US?" };
  assert.strictEqual(rules.jobfillMatchField(authField, mockProfile), "Authorized to work in US without sponsorship");

  const sponsorField = { id: "f21", matchType: "text", label: "Will you now or in the future require visa sponsorship?" };
  assert.strictEqual(rules.jobfillMatchField(sponsorField, mockProfile), "No");

  const noticeField = { id: "f22", matchType: "text", label: "What is your earliest availability or notice period?" };
  assert.strictEqual(rules.jobfillMatchField(noticeField, mockProfile), "2 weeks");
});

// 7. Sensitive Fields Exclusion Regex Test
it("should identify sensitive fields that should never be saved to learning memory", () => {
  const sensitiveLabels = [
    "Enter your Password",
    "Social Security Number (SSN)",
    "Confirm Account PIN",
    "Credit Card Number",
    "CVV / CVC Security Code",
    "Bank Account Number",
    "Mother's Maiden Name (Secret question)",
  ];

  const sensitivePattern = /password|passcode|ssn|social\s*security|pin\b|credit\s*card|debit\s*card|cvv|cvc|bank\s*account|routing|security\s*code|secret/i;

  for (const label of sensitiveLabels) {
    assert(sensitivePattern.test(label), `Should flag "${label}" as sensitive`);
  }

  const safeLabels = [
    "What is your target salary?",
    "Why are you interested in this role?",
    "Describe your experience with React",
    "Are you willing to relocate?",
  ];

  for (const label of safeLabels) {
    assert(!sensitivePattern.test(label), `Should NOT flag safe label "${label}"`);
  }
});

// 8. Dropdown Select Option Intelligent Matching Tests
it("should match select dropdown options intelligently", () => {
  // Country dropdown
  const countryField = {
    id: "sel_country",
    matchType: "select",
    label: "Country of Residence",
    options: ["Canada", "Mexico", "United States", "United Kingdom"],
  };
  assert.strictEqual(
    rules.jobfillMatchSelectOption(countryField, mockProfile),
    "United States",
    "Should match United States"
  );

  // Visa sponsorship dropdown
  const sponsorField = {
    id: "sel_sponsor",
    matchType: "select",
    label: "Will you now or in the future require visa sponsorship?",
    options: [
      "-- Select an option --",
      "Yes, I will require sponsorship",
      "No, I will not require visa sponsorship",
    ],
  };
  assert.strictEqual(
    rules.jobfillMatchSelectOption(sponsorField, mockProfile),
    "No, I will not require visa sponsorship",
    "Should select the negative sponsorship option"
  );

  // Gender dropdown
  const genderField = {
    id: "sel_gender",
    matchType: "select",
    label: "Gender Identity",
    options: ["Please select", "Female", "Male", "Non-Binary", "Decline to state"],
  };
  assert.strictEqual(
    rules.jobfillMatchSelectOption(genderField, mockProfile),
    "Non-Binary",
    "Should match candidate gender"
  );

  // Job Referral Source dropdown
  const sourceField = {
    id: "sel_source",
    matchType: "select",
    label: "How did you hear about this position?",
    options: ["Indeed", "Company Website", "LinkedIn", "Referral", "Other"],
  };
  assert.strictEqual(
    rules.jobfillMatchSelectOption(sourceField, mockProfile),
    "LinkedIn",
    "Should match default job source"
  );

  // Highest Degree dropdown
  const degreeField = {
    id: "sel_degree",
    matchType: "select",
    label: "Highest Level of Education Completed",
    options: ["High School", "Associate Degree", "Bachelor's Degree", "Master's Degree", "Doctorate"],
  };
  assert.strictEqual(
    rules.jobfillMatchSelectOption(degreeField, mockProfile),
    "Bachelor's Degree",
    "Should match Bachelor's degree from B.S. in Computer Science"
  );
});

// 9. Radio Button Group Matching Tests
it("should match radio button groups to the correct option", () => {
  // Sponsorship radio group
  const sponsorRadio = {
    id: "jobfill-group-sponsorship",
    matchType: "radio-group",
    groupQuestion: "Will you now or in the future require visa sponsorship?",
    options: [
      { id: "opt_yes", label: "Yes", value: "yes" },
      { id: "opt_no", label: "No", value: "no" },
    ],
  };
  const matchedSponsor = rules.jobfillMatchRadioGroup(sponsorRadio, mockProfile);
  assert.ok(matchedSponsor, "Should find matching radio option");
  assert.strictEqual(matchedSponsor.id, "opt_no", "Should select No for sponsorship");

  // Relocation radio group
  const relocateRadio = {
    id: "jobfill-group-relocate",
    matchType: "radio-group",
    groupQuestion: "Are you willing to relocate for this position?",
    options: [
      { id: "rel_yes", label: "Yes, I am open to relocating", value: "yes" },
      { id: "rel_no", label: "No, remote only", value: "no" },
    ],
  };
  const matchedRelocate = rules.jobfillMatchRadioGroup(relocateRadio, mockProfile);
  assert.ok(matchedRelocate, "Should find relocation radio");
  assert.strictEqual(matchedRelocate.id, "rel_yes", "Should select Yes for relocation");

  // Work Authorization radio group
  const authRadio = {
    id: "jobfill-group-auth",
    matchType: "radio-group",
    groupQuestion: "Are you legally authorized to work in the country of this role?",
    options: [
      { id: "auth_yes", label: "Yes, I am authorized", value: "yes" },
      { id: "auth_no", label: "No, I am not authorized", value: "no" },
    ],
  };
  const matchedAuth = rules.jobfillMatchRadioGroup(authRadio, mockProfile);
  assert.ok(matchedAuth, "Should find authorization radio");
  assert.strictEqual(matchedAuth.id, "auth_yes", "Should select Yes for authorization");
});

// 10. Date Formatting Tests
it("should format dates cleanly for date and month inputs", () => {
  assert.strictEqual(rules.jobfillFormatDate("2026-10-15", "date"), "2026-10-15");
  assert.strictEqual(rules.jobfillFormatDate("2026-10-15", "month"), "2026-10");
  assert.strictEqual(rules.jobfillFormatDate("2025", "date"), "2025-05-01");
  assert.strictEqual(rules.jobfillFormatDate("2025", "month"), "2025-05");
});

// 11. Profile Photo and Resume Field Type Detection Tests
it("should distinguish profile photos and resumes for file inputs", () => {
  const photoPatterns = /photo|picture|avatar|headshot|portrait|candidate\s*image|profile\s*image/i;
  const resumePatterns = /resume|cv|curriculum\s*vitae/i;

  const photoLabels = [
    "Upload Profile Photo",
    "Candidate Picture",
    "Upload Headshot (JPG/PNG)",
    "Avatar Image",
    "Applicant Photo",
  ];

  for (const label of photoLabels) {
    assert(photoPatterns.test(label), `"${label}" should be detected as photo`);
    assert(!resumePatterns.test(label), `"${label}" should NOT be detected as resume`);
  }

  const resumeLabels = [
    "Upload Resume",
    "Attach CV",
    "Curriculum Vitae",
    "Resume / CV (PDF)",
  ];

  for (const label of resumeLabels) {
    assert(resumePatterns.test(label), `"${label}" should be detected as resume`);
  }
});

// 12. ATS & Workday Compatibility Tests
it("should match Workday automation IDs and common ATS screening questions", () => {
  // Workday automation ID matching
  const wdFirst = { id: "wd1", matchType: "text", label: "legalnamesection_firstname" };
  assert.strictEqual(rules.jobfillMatchField(wdFirst, mockProfile), "Alex", "Should match Workday first name automation ID");

  const wdLast = { id: "wd2", matchType: "text", label: "legalnamesection_lastname" };
  assert.strictEqual(rules.jobfillMatchField(wdLast, mockProfile), "Morgan", "Should match Workday last name automation ID");

  const wdCity = { id: "wd3", matchType: "text", label: "addresssection_city" };
  assert.strictEqual(rules.jobfillMatchField(wdCity, mockProfile), "San Francisco", "Should match Workday city automation ID");

  const wdZip = { id: "wd4", matchType: "text", label: "addresssection_postalcode" };
  assert.strictEqual(rules.jobfillMatchField(wdZip, mockProfile), "94105", "Should match Workday postal code automation ID");

  // Common ATS screening questions
  const prevEmp = { id: "s1", matchType: "text", label: "Have you previously worked or been employed by our company?" };
  assert.strictEqual(rules.jobfillMatchField(prevEmp, mockProfile), null);

  const relatives = { id: "s2", matchType: "text", label: "Do you have any relatives or family members employed here?" };
  assert.strictEqual(rules.jobfillMatchField(relatives, mockProfile), null);

  const nonCompete = { id: "s3", matchType: "text", label: "Are you subject to any active non-compete or restrictive covenant?" };
  assert.strictEqual(rules.jobfillMatchField(nonCompete, mockProfile), null);

  const bgConsent = { id: "s4", matchType: "text", label: "Do you consent to a standard pre-employment background check?" };
  assert.strictEqual(rules.jobfillMatchField(bgConsent, mockProfile), null);

  const latinoQ = { id: "s5", matchType: "text", label: "Are you Hispanic or Latino?" };
  assert.strictEqual(rules.jobfillMatchField(latinoQ, mockProfile), null);
});

it("uses scoped autocomplete and leaves missing profile facts unanswered", () => {
  const field = { matchType: "text", autocomplete: "section-applicant shipping given-name" };
  assert.strictEqual(rules.jobfillMatchField(field, mockProfile), "Alex");
  for (const label of ["Gender", "Pronouns", "Phone country code", "Notice period", "Visa sponsorship"]) {
    assert.strictEqual(rules.jobfillMatchField({ matchType: "text", label }, {}), null, label);
  }
});

// 13. Floating Popups & Toolbars UI/UX Logic Tests
it("should truncate long strings cleanly with ellipsis for floating badges and popovers", () => {
  const content = require("../content.js");
  const shortText = content.jobfillTruncate("Short label", 20);
  assert.strictEqual(shortText, "Short label");

  const longText = content.jobfillTruncate("Please provide a comprehensive summary of your engineering experience", 25);
  assert.strictEqual(longText, "Please provide a comprehe…");
});

it("should escape HTML safely for floating popovers and memory modals", () => {
  const content = require("../content.js");
  const escaped = content.escapeHtml('<script>alert("xss")</script> & "test"');
  assert.strictEqual(escaped, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &quot;test&quot;');
});

it("should clamp floating popover and dock coordinates inside screen boundaries", () => {
  function clampCoordinates(x, y, elW, elH, winW, winH, pad = 10) {
    const minX = pad;
    const maxX = winW - elW - pad;
    const minY = pad;
    const maxY = winH - elH - pad;
    return {
      left: Math.max(minX, Math.min(maxX, x)),
      top: Math.max(minY, Math.min(maxY, y)),
    };
  }

  // Normal inside bounds
  const pos1 = clampCoordinates(100, 200, 300, 40, 1920, 1080);
  assert.strictEqual(pos1.left, 100);
  assert.strictEqual(pos1.top, 200);

  // Dragged too far off right edge
  const pos2 = clampCoordinates(2000, 500, 300, 40, 1920, 1080);
  assert.strictEqual(pos2.left, 1920 - 300 - 10);

  // Dragged too far off bottom edge
  const pos3 = clampCoordinates(100, 1500, 300, 40, 1920, 1080);
  assert.strictEqual(pos3.top, 1080 - 40 - 10);

  // Dragged negative offscreen
  const pos4 = clampCoordinates(-50, -20, 300, 40, 1920, 1080);
  assert.strictEqual(pos4.left, 10);
  assert.strictEqual(pos4.top, 10);
});

// 14. New Feature Tests: Show/Hide Review Popover & Attachment Card Positioning
it("should define SHOW_REVIEW_POPOVERS storage key in constants", () => {
  const defaults = require("../constants.js");
  assert.strictEqual(defaults.STORAGE_KEYS.SHOW_REVIEW_POPOVERS, "jobfill_show_review_popovers");
});

it("should find visible upload trigger element for file inputs", () => {
  const content = require("../content.js");
  // Mock element hierarchy
  const mockParent = {
    getBoundingClientRect: () => ({ width: 200, height: 60 }),
    querySelector: () => null,
  };
  const mockInput = {
    id: "resume-upload",
    parentElement: mockParent,
    closest: (sel) => (sel.includes("dropzone") ? mockParent : null),
  };

  const trigger = content.jobfillFindVisibleUploadTrigger(mockInput);
  assert.strictEqual(trigger, mockParent, "Should resolve visible container/dropzone for file input");
});

it("should position attachment card near upload button with correct placement", () => {
  function computeAttachmentPosition(buttonRect, cardW, cardH, winW, winH, margin = 10) {
    let top = buttonRect.bottom + margin;
    let placement = "bottom";
    if (top + cardH > winH - 10) {
      top = buttonRect.top - cardH - margin;
      placement = "top";
    }
    let left = buttonRect.left + buttonRect.width / 2 - cardW / 2;
    left = Math.max(16, Math.min(winW - cardW - 16, left));
    return { top: Math.round(top), left: Math.round(left), placement };
  }

  // Button near middle of page: should place bottom
  const pos1 = computeAttachmentPosition({ left: 300, top: 400, bottom: 440, width: 160 }, 275, 120, 1920, 1080);
  assert.strictEqual(pos1.placement, "bottom");
  assert.strictEqual(pos1.top, 450);
  assert.strictEqual(pos1.left, Math.round(300 + 80 - 275 / 2));

  // Button near bottom of page: should flip to top
  const pos2 = computeAttachmentPosition({ left: 300, top: 1000, bottom: 1040, width: 160 }, 275, 120, 1920, 1080);
  assert.strictEqual(pos2.placement, "top");
  assert.strictEqual(pos2.top, 1000 - 120 - 10);
});

// 15. Resume & JSON Import Validation, Truncation Handling, and Non-Destructive Merge Tests
it("should throw clear error on truncated/invalid JSON when throwOnError is true", () => {
  assert.throws(
    () => background.jobfillParseJsonLoose('{"personal_info": {"name": "Alex"', true),
    /invalid or incomplete JSON/i
  );
  // Default loose mode still returns {} for non-throwing callers
  assert.deepStrictEqual(background.jobfillParseJsonLoose('{"broken":', false), {});
});

it("should reject empty resume import input without file or sufficient text", async () => {
  await assert.rejects(
    () => background.handleParseResumeToProfile({ resumeText: "too short", resumeFile: null }),
    /upload a resume file or paste at least 50 characters/i
  );
});

it("ranks resumes from posting evidence and explains ties", () => {
  const resumes = [
    { id: "a", role: "Engineer", filename: "api.pdf", skills: ["Java"] },
    { id: "b", role: "Engineer", filename: "web.pdf", skills: ["JavaScript"] },
  ];
  const ranked = background.rankResumes(resumes, "JavaScript engineer");
  assert.strictEqual(ranked[0].resume.id, "b");
  assert.match(ranked[0].explanation, /javascript/i);
  assert.match(background.rankResumes(resumes, "Engineer")[0].explanation, /tied/i);
  assert.match(background.rankResumes(resumes, "Nurse")[0].explanation, /no matching/i);
});

// 16b. Direct Local Memory Matching (BEFORE Gemini) Tests
it("matches saved memory locally with exact/high-confidence match and guards negations & sensitive fields", () => {
  const memory = {
    "what are your salary expectations": { answer: "$150,000 base" },
    "are you willing to relocate to san francisco": { answer: "Yes, already local" },
    "preferred work arrangement": { answer: "Remote" },
  };

  const exact = rules.jobfillMatchMemory(
    { id: "m1", matchType: "text", label: "What are your salary expectations?" },
    memory
  );
  assert.ok(exact);
  assert.strictEqual(exact.answer, "$150,000 base");

  const negation = rules.jobfillMatchMemory(
    { id: "m2", matchType: "text", label: "Are you NOT willing to relocate to San Francisco?" },
    memory
  );
  assert.strictEqual(negation, null, "Must refuse local fill when negation mismatches");

  const sensitive = rules.jobfillMatchMemory(
    { id: "m3", matchType: "text", label: "Account password" },
    { "account password": { answer: "secret123" } }
  );
  assert.strictEqual(sensitive, null, "Must never autofill sensitive fields from memory");

  const badSelect = rules.jobfillMatchMemory(
    { id: "m4", matchType: "select", label: "Preferred work arrangement", options: ["On-site", "Hybrid"] },
    memory
  );
  assert.strictEqual(badSelect, null, "Must not return select answer not present in options");

  const goodSelect = rules.jobfillMatchMemory(
    { id: "m5", matchType: "select", label: "Preferred work arrangement", options: ["On-site", "Remote"] },
    memory
  );
  assert.ok(goodSelect);
  assert.strictEqual(goodSelect.answer, "Remote");
});

// 17. Application Tracker Deduplication & Auto-Logging Tests
it("should normalize job URLs by stripping tracking params, www, /apply suffix, and trailing slashes", () => {
  const u1 = background.normalizeJobUrl("https://www.jobs.lever.co/acme/123/apply/?utm_source=linkedin&gh_src=abc");
  const u2 = background.normalizeJobUrl("https://jobs.lever.co/acme/123");
  assert.strictEqual(u1, u2);
});

(async () => {
  total++;
  const store = {};
  const prevChrome = global.chrome;
  global.chrome = {
    storage: {
      local: {
        get: async (k) => ({ [k]: store[k] }),
        set: async (obj) => Object.assign(store, obj),
      },
    },
  };

  try {
    const first = await background.handleLogApplication({
      company: "Acme Corp",
      role: "Frontend Engineer",
      jobUrl: "https://boards.greenhouse.io/acme/jobs/123?utm_source=linkedin",
      status: "Draft",
    });

    assert.strictEqual(first.status, "Draft", "Auto-logged application should start as Draft");

    await background.handleLogApplication({
      id: first.id,
      status: "Applied",
    });

    await background.handleLogApplication({
      id: first.id,
      status: "Interviewing",
      notes: "Recruiter screen scheduled",
    });

    const second = await background.handleLogApplication({
      company: "Acme Corp",
      role: "Frontend Engineer",
      jobUrl: "https://boards.greenhouse.io/acme/jobs/123/?gh_src=123",
      status: "Draft",
      selectedResume: "frontend-resume.pdf",
    });

    assert.strictEqual(second.id, first.id, "Should reuse existing application record");
    assert.strictEqual(second.status, "Interviewing", "Should preserve user-updated status and never downgrade to Draft");
    assert.strictEqual(second.notes, "Recruiter screen scheduled", "Should preserve user notes");
    assert.strictEqual(second.selectedResume, "frontend-resume.pdf", "Should attach resume on update");
    assert.strictEqual(store.jobfill_applications.length, 1, "Should not create duplicate entries");
    console.log("  ✓ should deduplicate auto-logged applications by normalized URL and preserve user status");
    passed++;
  } catch (err) {
    console.error("  ✗ should deduplicate auto-logged applications by normalized URL and preserve user status");
    console.error(`    ${err.message}`);
  } finally {
    global.chrome = prevChrome;
  }

  console.log("==========================================");
  console.log(` Summary: ${passed}/${total} tests passed!`);
  console.log("==========================================");

  if (passed !== total) {
    process.exit(1);
  }
})();

