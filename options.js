// options.js — Comprehensive settings, Tracker, Writing Assistant, and Profile manager

const K = (typeof JOBFILL_DEFAULTS !== "undefined" && JOBFILL_DEFAULTS.STORAGE_KEYS) || {
  API_KEY: "jobfill_api_key",
  PROFILE: "jobfill_profile",
  MAPPING_MODEL: "jobfill_mapping_model",
  WRITING_MODEL: "jobfill_writing_model",
  LOG: "jobfill_log",
  RESUMES: "jobfill_resumes",
  USER_MEMORY: "jobfill_user_memory",
  APPLICATIONS: "jobfill_applications",
  OVERWRITE_EXISTING: "jobfill_overwrite_existing",
  COVER_LETTERS: "jobfill_cover_letters",
  SHOW_REVIEW_POPOVERS: "jobfill_show_review_popovers",
};

// DOM References
const navItems = document.querySelectorAll(".nav-item");
const tabPanes = document.querySelectorAll(".tab-pane");
const toast = document.getElementById("toast");

// General Elements
const apiKeyInput = document.getElementById("apiKey");
const toggleKeyVisibility = document.getElementById("toggleKeyVisibility");
const saveKeyBtn = document.getElementById("saveKeyBtn");
const testKeyBtn = document.getElementById("testKeyBtn");
const keySpinner = document.getElementById("keySpinner");
const keyStatus = document.getElementById("keyStatus");
const overwriteExistingToggle = document.getElementById("overwriteExistingToggle");
const showReviewPopoversToggle = document.getElementById("showReviewPopoversToggle");

// Profile Elements
const viewVisualBtn = document.getElementById("viewVisualBtn");
const viewJsonBtn = document.getElementById("viewJsonBtn");
const visualProfileView = document.getElementById("visualProfileView");
const jsonProfileView = document.getElementById("jsonProfileView");
const profileFile = document.getElementById("profileFile");
const profileText = document.getElementById("profileText");
const saveProfileBtn = document.getElementById("saveProfileBtn");
const profileStatus = document.getElementById("profileStatus");
const formatJsonBtn = document.getElementById("formatJsonBtn");
const copyJsonBtn = document.getElementById("copyJsonBtn");
const resetDefaultBtn = document.getElementById("resetDefaultBtn");

// Visual Form Fields
const profName = document.getElementById("profName");
const profTitle = document.getElementById("profTitle");
const profEmail = document.getElementById("profEmail");
const profPhone = document.getElementById("profPhone");
const profLocation = document.getElementById("profLocation");
const profStatus = document.getElementById("profStatus");
const profLinkedin = document.getElementById("profLinkedin");
const profGithub = document.getElementById("profGithub");
const profWebsite = document.getElementById("profWebsite");
const profTelegram = document.getElementById("profTelegram");
const profSummary = document.getElementById("profSummary");
const profExpYears = document.getElementById("profExpYears");
const profProjects = document.getElementById("profProjects");
const profTechSkills = document.getElementById("profTechSkills");
const profCoreSkills = document.getElementById("profCoreSkills");
const saveVisualProfileBtn = document.getElementById("saveVisualProfileBtn");
// Photo Elements
const photoFileInput = document.getElementById("photoFileInput");
const uploadPhotoBtn = document.getElementById("uploadPhotoBtn");
const removePhotoBtn = document.getElementById("removePhotoBtn");
const photoPreviewImg = document.getElementById("photoPreviewImg");
const photoPlaceholder = document.getElementById("photoPlaceholder");
const photoStatus = document.getElementById("photoStatus");

// Additional Demographic & Logistics Visual Form Fields
const profWorkAuth = document.getElementById("profWorkAuth");
const profSponsorship = document.getElementById("profSponsorship");
const profNotice = document.getElementById("profNotice");
const profRelocate = document.getElementById("profRelocate");
const profGender = document.getElementById("profGender");
const profPronouns = document.getElementById("profPronouns");
const profVeteran = document.getElementById("profVeteran");
const profDisability = document.getElementById("profDisability");
const profEthnicity = document.getElementById("profEthnicity");
const profJobSource = document.getElementById("profJobSource");

// Import from Resume Modal
const openResumeImportBtn = document.getElementById("openResumeImportBtn");
const resumeImportModal = document.getElementById("resumeImportModal");
const importModalTitle = document.getElementById("importModalTitle");
const closeImportModalBtn = document.getElementById("closeImportModalBtn");
const cancelImportBtn = document.getElementById("cancelImportBtn");
const startImportBtn = document.getElementById("startImportBtn");
const importSpinner = document.getElementById("importSpinner");
const rawResumeText = document.getElementById("rawResumeText");
const importErrorBanner = document.getElementById("importErrorBanner");
const importInputStep = document.getElementById("importInputStep");
const resumeImportDropzone = document.getElementById("resumeImportDropzone");
const resumeImportFile = document.getElementById("resumeImportFile");
const importFileChip = document.getElementById("importFileChip");
const importFileName = document.getElementById("importFileName");
const clearImportFileBtn = document.getElementById("clearImportFileBtn");
const importReviewStep = document.getElementById("importReviewStep");
const importDiffList = document.getElementById("importDiffList");
const backToImportInputBtn = document.getElementById("backToImportInputBtn");
const confirmImportMergeBtn = document.getElementById("confirmImportMergeBtn");

// Application Tracker Elements
const totalAppsMetric = document.getElementById("totalAppsMetric");
const appliedAppsMetric = document.getElementById("appliedAppsMetric");
const interviewingAppsMetric = document.getElementById("interviewingAppsMetric");
const offeredAppsMetric = document.getElementById("offeredAppsMetric");
const rejectedAppsMetric = document.getElementById("rejectedAppsMetric");
const trackerSearch = document.getElementById("trackerSearch");
const trackerStatusFilter = document.getElementById("trackerStatusFilter");
const exportAppsBtn = document.getElementById("exportAppsBtn");
const addAppBtn = document.getElementById("addAppBtn");
const appsTableBody = document.getElementById("appsTableBody");

// Add / Edit Application Modal
const appEditModal = document.getElementById("appEditModal");
const appModalTitle = document.getElementById("appModalTitle");
const closeAppModalBtn = document.getElementById("closeAppModalBtn");
const cancelAppBtn = document.getElementById("cancelAppBtn");
const saveAppRecordBtn = document.getElementById("saveAppRecordBtn");
const editAppId = document.getElementById("editAppId");
const appCompany = document.getElementById("appCompany");
const appRole = document.getElementById("appRole");
const appStatus = document.getElementById("appStatus");
const appDate = document.getElementById("appDate");
const appFollowUp = document.getElementById("appFollowUp");
const appSalary = document.getElementById("appSalary");
const appJobUrl = document.getElementById("appJobUrl");
const appNotes = document.getElementById("appNotes");

// AI Writing Assistant Elements
const writerMode = document.getElementById("writerMode");
const writerTone = document.getElementById("writerTone");
const writerCompany = document.getElementById("writerCompany");
const writerRole = document.getElementById("writerRole");
const writerQuestion = document.getElementById("writerQuestion");
const writerJobDesc = document.getElementById("writerJobDesc");
const writerLenBtns = document.querySelectorAll(".writer-len-btn");
const generateWritingBtn = document.getElementById("generateWritingBtn");
const writerSpinner = document.getElementById("writerSpinner");
const writerStatus = document.getElementById("writerStatus");
const writerOutputCard = document.getElementById("writerOutputCard");
const writerWordCount = document.getElementById("writerWordCount");
const copyWriterBtn = document.getElementById("copyWriterBtn");
const saveDraftBtn = document.getElementById("saveDraftBtn");
const writerOutputText = document.getElementById("writerOutputText");

// Resumes Elements
const resumeDropzone = document.getElementById("resumeDropzone");
const resumeFile = document.getElementById("resumeFile");
const resumeRole = document.getElementById("resumeRole");
const addResumeBtn = document.getElementById("addResumeBtn");
const resumeStatus = document.getElementById("resumeStatus");
const resumeList = document.getElementById("resumeList");

// Models Elements
const mappingModelInput = document.getElementById("mappingModel");
const writingModelInput = document.getElementById("writingModel");
const saveModelsBtn = document.getElementById("saveModelsBtn");
const modelStatus = document.getElementById("modelStatus");
const presetPills = document.querySelectorAll(".preset-pill[data-target]");

// Memory Elements
const viewMemoryBtn = document.getElementById("viewMemoryBtn");
const memoryCount = document.getElementById("memoryCount");

let currentProfile = {};
let resumes = [];
let applications = [];
let selectedWriterLength = "medium";
let toastTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
  setupNavigation();
  setupEyeToggle();
  setupProfileViewSwitch();
  setupPhotoUpload();
  setupResumeDropzone();
  setupPresetPills();
  setupTracker();
  setupWriter();
  setupResumeImport();
  await loadExisting();
});

// ---------- Navigation ----------
function setupNavigation() {
  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      switchTab(targetTab);
    });
  });
}

function switchTab(tabId) {
  navItems.forEach((item) => {
    item.classList.toggle("active", item.getAttribute("data-tab") === tabId);
  });
  tabPanes.forEach((pane) => {
    pane.classList.toggle("active", pane.id === tabId);
  });
}

// ---------- Show/Hide API Key ----------
function setupEyeToggle() {
  toggleKeyVisibility.addEventListener("click", () => {
    const isPass = apiKeyInput.type === "password";
    apiKeyInput.type = isPass ? "text" : "password";
    toggleKeyVisibility.innerHTML = isPass
      ? `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`
      : `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
  });
}

// ---------- Profile View Switcher ----------
function setupProfileViewSwitch() {
  viewVisualBtn.addEventListener("click", () => {
    viewVisualBtn.classList.add("active");
    viewJsonBtn.classList.remove("active");
    visualProfileView.classList.remove("hidden");
    jsonProfileView.classList.add("hidden");
    syncJsonToVisual();
  });

  viewJsonBtn.addEventListener("click", () => {
    viewJsonBtn.classList.add("active");
    viewVisualBtn.classList.remove("active");
    jsonProfileView.classList.remove("hidden");
    visualProfileView.classList.add("hidden");
    syncVisualToJson();
  });
}

// ---------- Presets for Models ----------
function setupPresetPills() {
  presetPills.forEach((pill) => {
    pill.addEventListener("click", () => {
      const targetInput = document.getElementById(pill.getAttribute("data-target"));
      const val = pill.getAttribute("data-val");
      if (targetInput && val) {
        targetInput.value = val;
        showToast(`Model preset: ${val}`);
      }
    });
  });
}

// ---------- Photo Upload & Preview ----------
function setupPhotoUpload() {
  uploadPhotoBtn.addEventListener("click", () => photoFileInput.click());

  photoFileInput.addEventListener("change", () => {
    if (photoFileInput.files && photoFileInput.files[0]) {
      const file = photoFileInput.files[0];
      if (!file.type.startsWith("image/")) {
        showToast("Please select an image file (JPG, PNG, WEBP)");
        return;
      }
      if (file.size > 3.5 * 1024 * 1024) {
        showToast("Image too large (maximum 3.5 MB)");
        return;
      }

      const reader = new FileReader();
      reader.onload = async (e) => {
        const dataUri = e.target.result;
        const photoObj = {
          filename: file.name,
          data: dataUri,
          mimeType: file.type,
        };
        await chrome.storage.local.set({ [K.PROFILE_PHOTO]: photoObj });
        renderPhotoPreview(photoObj);
        showToast("Profile photo updated ✓");
      };
      reader.readAsDataURL(file);
    }
  });

  removePhotoBtn.addEventListener("click", async () => {
    await chrome.storage.local.remove(K.PROFILE_PHOTO);
    renderPhotoPreview(null);
    showToast("Profile photo removed");
  });
}

function renderPhotoPreview(photoObj) {
  if (photoObj && photoObj.data) {
    photoPreviewImg.src = photoObj.data;
    photoPreviewImg.classList.remove("hidden");
    photoPlaceholder.classList.add("hidden");
    removePhotoBtn.classList.remove("hidden");
  } else {
    photoPreviewImg.src = "";
    photoPreviewImg.classList.add("hidden");
    photoPlaceholder.classList.remove("hidden");
    removePhotoBtn.classList.add("hidden");
  }
}

// ---------- Data Loading ----------
async function loadExisting() {
  const stored = await chrome.storage.local.get([
    K.API_KEY,
    K.PROFILE,
    K.MAPPING_MODEL,
    K.WRITING_MODEL,
    K.RESUMES,
    K.USER_MEMORY,
    K.APPLICATIONS,
    K.OVERWRITE_EXISTING,
    K.PROFILE_PHOTO,
    K.SHOW_REVIEW_POPOVERS,
  ]);

  if (stored[K.API_KEY]) {
    apiKeyInput.value = stored[K.API_KEY];
  }

  overwriteExistingToggle.checked = Boolean(stored[K.OVERWRITE_EXISTING]);
  if (showReviewPopoversToggle) {
    showReviewPopoversToggle.checked = stored[K.SHOW_REVIEW_POPOVERS] !== false;
  }

  renderPhotoPreview(stored[K.PROFILE_PHOTO] || null);

  if (stored[K.PROFILE]) {
    currentProfile = stored[K.PROFILE];
  } else {
    try {
      const res = await fetch(chrome.runtime.getURL("profile.json"));
      currentProfile = await res.json();
    } catch (_) {
      currentProfile = {};
    }
  }

  profileText.value = JSON.stringify(currentProfile, null, 2);
  populateVisualForm(currentProfile);

  mappingModelInput.value = stored[K.MAPPING_MODEL] || JOBFILL_DEFAULTS.MAPPING_MODEL;
  writingModelInput.value = stored[K.WRITING_MODEL] || JOBFILL_DEFAULTS.WRITING_MODEL;

  resumes = stored[K.RESUMES] || [];
  renderResumes(resumes);

  applications = stored[K.APPLICATIONS] || [];
  renderApplications(applications);

  const memory = stored[K.USER_MEMORY] || {};
  updateMemoryCount(Object.keys(memory).length);
}

function updateMemoryCount(count) {
  memoryCount.textContent =
    count === 0 ? "No learned answers yet" : `${count} answer${count === 1 ? "" : "s"} saved in memory`;
}

// ---------- API Key & Overwrite Handlers ----------
saveKeyBtn.addEventListener("click", async () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    setStatus(keyStatus, "Please enter an API key", "error");
    return;
  }
  await chrome.storage.local.set({ [K.API_KEY]: key });
  setStatus(keyStatus, "Key saved", "ok");
  showToast("API key saved");
});

testKeyBtn.addEventListener("click", async () => {
  const key = apiKeyInput.value.trim();
  if (!key) {
    setStatus(keyStatus, "Enter a key first", "error");
    return;
  }

  testKeyBtn.disabled = true;
  keySpinner.classList.remove("hidden");
  setStatus(keyStatus, "Testing...", "");

  try {
    const res = await chrome.runtime.sendMessage({ action: "testApiKey" });
    if (res && res.ok) {
      setStatus(keyStatus, "Connection verified ✓", "ok");
      showToast("Gemini API connection successful");
    } else {
      setStatus(keyStatus, `Error: ${res?.error || "Connection failed"}`, "error");
    }
  } catch (err) {
    setStatus(keyStatus, `Error: ${err.message}`, "error");
  } finally {
    testKeyBtn.disabled = false;
    keySpinner.classList.add("hidden");
  }
});

overwriteExistingToggle.addEventListener("change", async () => {
  await chrome.storage.local.set({ [K.OVERWRITE_EXISTING]: overwriteExistingToggle.checked });
  showToast(overwriteExistingToggle.checked ? "Overwrite enabled" : "Overwrite disabled");
});

if (showReviewPopoversToggle) {
  showReviewPopoversToggle.addEventListener("change", async () => {
    await chrome.storage.local.set({ [K.SHOW_REVIEW_POPOVERS]: showReviewPopoversToggle.checked });
    showToast(showReviewPopoversToggle.checked ? "Review popovers enabled" : "Review popovers hidden");
  });
}

// ---------- Visual Profile Form Population & Sync ----------
function populateVisualForm(profile) {
  const p = profile.personal_info || {};
  profName.value = p.name || "";
  profTitle.value = p.title || "";
  profEmail.value = p.email || "";
  profPhone.value = p.phone || "";
  profLocation.value = p.location || "";
  profStatus.value = p.status || "";
  profLinkedin.value = p.linkedin || "";
  profGithub.value = p.github || "";
  profWebsite.value = p.website || "";
  profTelegram.value = p.telegram || "";

  // Demographic & Logistics
  profWorkAuth.value = p.work_authorization || "";
  profSponsorship.value = p.sponsorship_required || "No";
  profNotice.value = p.notice_period || "";
  profRelocate.value = p.willing_to_relocate || "Yes";
  profGender.value = p.gender || "Male";
  profPronouns.value = p.pronouns || "";
  profVeteran.value = p.veteran_status || "I am not a protected veteran";
  profDisability.value = p.disability_status || "No, I do not have a disability";
  profEthnicity.value = p.race_ethnicity || "";
  profJobSource.value = p.job_source || "LinkedIn";

  profSummary.value = profile.summary || "";

  const stats = profile.stats || {};
  profExpYears.value = stats.years_experience || "";
  profProjects.value = stats.projects_completed || "";

  const skills = profile.skills || {};
  profTechSkills.value = (skills.technologies || []).join(", ");
  profCoreSkills.value = (skills.core_competencies || []).join(", ");
}

function syncVisualToJson() {
  currentProfile.personal_info = currentProfile.personal_info || {};
  currentProfile.personal_info.name = profName.value.trim();
  currentProfile.personal_info.title = profTitle.value.trim();
  currentProfile.personal_info.email = profEmail.value.trim();
  currentProfile.personal_info.phone = profPhone.value.trim();
  currentProfile.personal_info.location = profLocation.value.trim();
  currentProfile.personal_info.status = profStatus.value.trim();
  currentProfile.personal_info.linkedin = profLinkedin.value.trim();
  currentProfile.personal_info.github = profGithub.value.trim();
  currentProfile.personal_info.website = profWebsite.value.trim();
  currentProfile.personal_info.telegram = profTelegram.value.trim();

  // Demographic & Logistics
  currentProfile.personal_info.work_authorization = profWorkAuth.value.trim();
  currentProfile.personal_info.sponsorship_required = profSponsorship.value.trim();
  currentProfile.personal_info.notice_period = profNotice.value.trim();
  currentProfile.personal_info.willing_to_relocate = profRelocate.value.trim();
  currentProfile.personal_info.gender = profGender.value.trim();
  currentProfile.personal_info.pronouns = profPronouns.value.trim();
  currentProfile.personal_info.veteran_status = profVeteran.value.trim();
  currentProfile.personal_info.disability_status = profDisability.value.trim();
  currentProfile.personal_info.race_ethnicity = profEthnicity.value.trim();
  currentProfile.personal_info.job_source = profJobSource.value.trim();

  currentProfile.summary = profSummary.value.trim();

  const stats = currentProfile.stats || {};
  currentProfile.stats = stats;
  currentProfile.stats.years_experience = profExpYears.value.trim();
  currentProfile.stats.projects_completed = profProjects.value.trim();

  currentProfile.skills = currentProfile.skills || {};
  currentProfile.skills.technologies = profTechSkills.value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  currentProfile.skills.core_competencies = profCoreSkills.value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  profileText.value = JSON.stringify(currentProfile, null, 2);
}


function syncJsonToVisual() {
  try {
    const parsed = JSON.parse(profileText.value);
    currentProfile = parsed;
    populateVisualForm(parsed);
  } catch (_) {}
}

saveVisualProfileBtn.addEventListener("click", async () => {
  syncVisualToJson();
  await chrome.storage.local.set({ [K.PROFILE]: currentProfile });
  setStatus(visualProfileStatus, "Saved ✓", "ok");
  showToast("Profile saved successfully");
});

// ---------- JSON Mode Handlers ----------
saveProfileBtn.addEventListener("click", async () => {
  try {
    const parsed = JSON.parse(profileText.value);
    currentProfile = parsed;
    await chrome.storage.local.set({ [K.PROFILE]: parsed });
    populateVisualForm(parsed);
    setStatus(profileStatus, "Saved ✓", "ok");
    showToast("Profile JSON saved");
  } catch (err) {
    setStatus(profileStatus, `Invalid JSON: ${err.message}`, "error");
  }
});

formatJsonBtn.addEventListener("click", () => {
  try {
    const parsed = JSON.parse(profileText.value);
    profileText.value = JSON.stringify(parsed, null, 2);
    showToast("JSON formatted");
  } catch (err) {
    showToast("Invalid JSON");
  }
});

copyJsonBtn.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(profileText.value);
    showToast("Copied to clipboard");
  } catch (_) {
    showToast("Copy failed");
  }
});

resetDefaultBtn.addEventListener("click", async () => {
  if (confirm("Reset profile to sample template?")) {
    try {
      const res = await fetch(chrome.runtime.getURL("profile.json"));
      const bundled = await res.json();
      currentProfile = bundled;
      profileText.value = JSON.stringify(bundled, null, 2);
      populateVisualForm(bundled);
      await chrome.storage.local.set({ [K.PROFILE]: bundled });
      showToast("Profile reset to sample");
    } catch (_) {
      showToast("Error resetting profile");
    }
  }
});

function validateProfileSchema(obj) {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
    return { valid: false, error: "Profile JSON must be a JSON object." };
  }
  const knownKeys = ["personal_info", "summary", "skills", "experience", "education", "projects", "stats"];
  const hasKnownKey = knownKeys.some((k) => Object.prototype.hasOwnProperty.call(obj, k));
  if (!hasKnownKey) {
    return {
      valid: false,
      error: "File does not look like a JobFill profile (missing personal_info, skills, experience, or education).",
    };
  }
  if (obj.personal_info !== undefined && (typeof obj.personal_info !== "object" || Array.isArray(obj.personal_info) || obj.personal_info === null)) {
    return { valid: false, error: "'personal_info' must be an object." };
  }
  return { valid: true };
}

function mergeExtractedProfile(current, extracted, selection) {
  const next = JSON.parse(JSON.stringify(current || {}));

  if (selection.personal_info && extracted.personal_info && typeof extracted.personal_info === "object") {
    next.personal_info = { ...(next.personal_info || {}) };
    for (const [key, val] of Object.entries(extracted.personal_info)) {
      if (typeof val === "string" && val.trim() !== "") {
        next.personal_info[key] = val.trim();
      }
    }
  }

  if (selection.summary && typeof extracted.summary === "string" && extracted.summary.trim() !== "") {
    next.summary = extracted.summary.trim();
  }

  if (selection.skills && extracted.skills && typeof extracted.skills === "object") {
    next.skills = next.skills || {};
    if (Array.isArray(extracted.skills.technologies)) {
      next.skills.technologies = Array.from(
        new Set([...(next.skills.technologies || []), ...extracted.skills.technologies.filter(Boolean)])
      );
    }
    if (Array.isArray(extracted.skills.core_competencies)) {
      next.skills.core_competencies = Array.from(
        new Set([...(next.skills.core_competencies || []), ...extracted.skills.core_competencies.filter(Boolean)])
      );
    }
  }

  const mergeArraySection = (key, mode, dedupeFn) => {
    const incoming = Array.isArray(extracted[key]) ? extracted[key] : [];
    if (incoming.length === 0) return;
    if (mode === "replace" || !Array.isArray(next[key]) || next[key].length === 0) {
      next[key] = incoming;
    } else {
      const existingKeys = new Set(next[key].map(dedupeFn));
      const uniqueNew = incoming.filter((item) => !existingKeys.has(dedupeFn(item)));
      next[key] = [...uniqueNew, ...next[key]];
    }
  };

  if (selection.experience) {
    mergeArraySection("experience", selection.experienceMode || "merge", (e) =>
      `${(e.company || "").toLowerCase()}|${(e.role || "").toLowerCase()}|${(e.duration || "").toLowerCase()}`
    );
  }

  if (selection.education) {
    mergeArraySection("education", selection.educationMode || "merge", (ed) =>
      `${(ed.institution || "").toLowerCase()}|${(ed.degree || "").toLowerCase()}`
    );
  }

  if (selection.projects) {
    mergeArraySection("projects", selection.projectsMode || "merge", (p) =>
      `${(p.title || "").toLowerCase()}`
    );
  }

  if (selection.stats && extracted.stats && typeof extracted.stats === "object") {
    next.stats = { ...(next.stats || {}) };
    for (const [key, val] of Object.entries(extracted.stats)) {
      if (val !== undefined && val !== null && String(val).trim() !== "") {
        next.stats[key] = String(val).trim();
      }
    }
  }

  return next;
}

profileFile.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) {
    setStatus(profileStatus, "File too large (max 2 MB)", "error");
    showToast("Profile JSON exceeds 2 MB limit");
    profileFile.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = async (evt) => {
    try {
      const parsed = JSON.parse(evt.target.result);
      const check = validateProfileSchema(parsed);
      if (!check.valid) {
        setStatus(profileStatus, check.error, "error");
        showToast(check.error);
        return;
      }

      const previousSnapshot = JSON.parse(JSON.stringify(currentProfile || {}));
      currentProfile = parsed;
      profileText.value = JSON.stringify(parsed, null, 2);
      populateVisualForm(parsed);
      await chrome.storage.local.set({ [K.PROFILE]: parsed });
      setStatus(profileStatus, "Imported ✓", "ok");
      showToast("Profile imported from JSON ✓", {
        actionLabel: "Undo import",
        onAction: async () => {
          currentProfile = previousSnapshot;
          profileText.value = JSON.stringify(previousSnapshot, null, 2);
          populateVisualForm(previousSnapshot);
          await chrome.storage.local.set({ [K.PROFILE]: previousSnapshot });
          setStatus(profileStatus, "Import undone", "");
          showToast("Import undone — previous profile restored");
        },
      });
    } catch (err) {
      setStatus(profileStatus, "Invalid JSON: " + err.message, "error");
      showToast("Invalid JSON file: " + err.message);
    } finally {
      profileFile.value = "";
    }
  };
  reader.readAsText(file);
});

// ---------- Import Profile from Resume Modal ----------
function setupResumeImport() {
  let pendingResumeFile = null; // { filename, mimeType, data }
  let pendingExtractedProfile = null;

  function showImportError(msg) {
    if (!msg) {
      importErrorBanner.classList.add("hidden");
      importErrorBanner.textContent = "";
      return;
    }
    importErrorBanner.textContent = msg;
    importErrorBanner.classList.remove("hidden");
  }

  function resetImportModal() {
    pendingResumeFile = null;
    pendingExtractedProfile = null;
    rawResumeText.value = "";
    resumeImportFile.value = "";
    importFileChip.classList.add("hidden");
    importDiffList.innerHTML = "";
    showImportError("");
    importModalTitle.textContent = "Import Profile from Resume";
    importInputStep.classList.remove("hidden");
    importReviewStep.classList.add("hidden");
    backToImportInputBtn.classList.add("hidden");
    startImportBtn.classList.remove("hidden");
    confirmImportMergeBtn.classList.add("hidden");
  }

  function handleSelectedImportFile(file) {
    showImportError("");
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showImportError("File is too large. Maximum supported size is 5 MB.");
      return;
    }

    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name);
    const isText = /^text\//i.test(file.type) || /\.(txt|md|text)$/i.test(file.name);

    if (!isPdf && !isText) {
      showImportError("Unsupported file type. Please upload a PDF, TXT, or MD file.");
      return;
    }

    if (isText) {
      const reader = new FileReader();
      reader.onload = () => {
        pendingResumeFile = null;
        importFileChip.classList.add("hidden");
        rawResumeText.value = String(reader.result || "");
      };
      reader.onerror = () => showImportError("Failed to read text file.");
      reader.readAsText(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      pendingResumeFile = {
        filename: file.name,
        mimeType: "application/pdf",
        data: base64,
      };
      importFileName.textContent = `${file.name} (${formatBytes(file.size)})`;
      importFileChip.classList.remove("hidden");
    };
    reader.onerror = () => showImportError("Failed to read PDF file.");
    reader.readAsDataURL(file);
  }

  openResumeImportBtn.addEventListener("click", () => {
    resetImportModal();
    resumeImportModal.classList.remove("hidden");
  });

  closeImportModalBtn.addEventListener("click", () => resumeImportModal.classList.add("hidden"));
  cancelImportBtn.addEventListener("click", () => resumeImportModal.classList.add("hidden"));

  resumeImportDropzone.addEventListener("click", () => resumeImportFile.click());
  resumeImportFile.addEventListener("change", (e) => {
    handleSelectedImportFile(e.target.files[0]);
    resumeImportFile.value = "";
  });

  resumeImportDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    resumeImportDropzone.classList.add("dragover");
  });
  resumeImportDropzone.addEventListener("dragleave", () => {
    resumeImportDropzone.classList.remove("dragover");
  });
  resumeImportDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    resumeImportDropzone.classList.remove("dragover");
    handleSelectedImportFile(e.dataTransfer.files[0]);
  });

  clearImportFileBtn.addEventListener("click", () => {
    pendingResumeFile = null;
    importFileChip.classList.add("hidden");
  });

  backToImportInputBtn.addEventListener("click", () => {
    showImportError("");
    importModalTitle.textContent = "Import Profile from Resume";
    importReviewStep.classList.add("hidden");
    importInputStep.classList.remove("hidden");
    backToImportInputBtn.classList.add("hidden");
    confirmImportMergeBtn.classList.add("hidden");
    startImportBtn.classList.remove("hidden");
  });

  function renderImportDiff(extracted) {
    const cards = [];
    const curPersonal = currentProfile.personal_info || {};
    const extPersonal = extracted.personal_info || {};
    const personalDiffs = Object.entries(extPersonal).filter(([, v]) => typeof v === "string" && v.trim() !== "");

    if (personalDiffs.length > 0) {
      const rowsHtml = personalDiffs
        .map(([k, v]) => {
          const oldVal = curPersonal[k] || "";
          return `<div class="diff-row">
            <span class="diff-key">${escapeHtml(k)}</span>
            ${oldVal && oldVal !== v ? `<span class="diff-old">${escapeHtml(oldVal)}</span><span>→</span>` : ""}
            <span class="diff-new">${escapeHtml(v)}</span>
          </div>`;
        })
        .join("");
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-section="personal_info" checked />
              <span>Personal Info (${personalDiffs.length} field${personalDiffs.length === 1 ? "" : "s"})</span>
            </label>
          </div>
          <div class="diff-rows">${rowsHtml}</div>
        </div>
      `);
    }

    if (typeof extracted.summary === "string" && extracted.summary.trim() !== "") {
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-section="summary" checked />
              <span>Professional Summary</span>
            </label>
          </div>
          <div class="diff-rows">
            <div class="diff-row"><span class="diff-new">${escapeHtml(extracted.summary.trim().slice(0, 220))}${extracted.summary.length > 220 ? "…" : ""}</span></div>
          </div>
        </div>
      `);
    }

    const extTech = (extracted.skills && Array.isArray(extracted.skills.technologies) ? extracted.skills.technologies : []).filter(Boolean);
    const extCore = (extracted.skills && Array.isArray(extracted.skills.core_competencies) ? extracted.skills.core_competencies : []).filter(Boolean);
    if (extTech.length > 0 || extCore.length > 0) {
      const existingTech = new Set((currentProfile.skills?.technologies || []).map((s) => s.toLowerCase()));
      const existingCore = new Set((currentProfile.skills?.core_competencies || []).map((s) => s.toLowerCase()));
      const allTags = [
        ...extTech.map((s) => ({ s, isNew: !existingTech.has(s.toLowerCase()) })),
        ...extCore.map((s) => ({ s, isNew: !existingCore.has(s.toLowerCase()) })),
      ];
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-section="skills" checked />
              <span>Skills (${allTags.filter((t) => t.isNew).length} new, ${allTags.length} total)</span>
            </label>
          </div>
          <div>${allTags.slice(0, 18).map((t) => `<span class="diff-tag-new">${t.isNew ? "+ " : ""}${escapeHtml(t.s)}</span>`).join("")}${allTags.length > 18 ? `<span class="field-desc"> +${allTags.length - 18} more</span>` : ""}</div>
        </div>
      `);
    }

    const addArraySectionCard = (key, title, formatter) => {
      const items = Array.isArray(extracted[key]) ? extracted[key] : [];
      if (items.length === 0) return;
      const existingCount = Array.isArray(currentProfile[key]) ? currentProfile[key].length : 0;
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-section="${key}" checked />
              <span>${title} (${items.length} extracted)</span>
            </label>
            ${existingCount > 0 ? `
              <select class="select-filter diff-mode-select" data-mode-for="${key}">
                <option value="merge">Merge with existing (${existingCount})</option>
                <option value="replace">Replace existing</option>
              </select>
            ` : ""}
          </div>
          <div class="diff-rows">
            ${items.slice(0, 4).map((item) => `<div class="diff-row"><span class="diff-new">• ${escapeHtml(formatter(item))}</span></div>`).join("")}
            ${items.length > 4 ? `<div class="field-desc">+ ${items.length - 4} more</div>` : ""}
          </div>
        </div>
      `);
    };

    addArraySectionCard("experience", "Experience", (e) => `${e.role || "Role"} at ${e.company || "Company"}${e.duration ? ` (${e.duration})` : ""}`);
    addArraySectionCard("education", "Education", (ed) => `${ed.degree || "Degree"} — ${ed.institution || "Institution"}`);
    addArraySectionCard("projects", "Projects", (p) => p.title || "Project");

    if (cards.length === 0) {
      importDiffList.innerHTML = `<div class="field-desc">No non-empty fields were extracted. Go back and try pasting fuller resume text.</div>`;
      confirmImportMergeBtn.disabled = true;
    } else {
      importDiffList.innerHTML = cards.join("");
      confirmImportMergeBtn.disabled = false;
    }
  }

  startImportBtn.addEventListener("click", async () => {
    showImportError("");
    const text = rawResumeText.value.trim();
    if (!pendingResumeFile && text.length < 50) {
      showImportError("Please upload a PDF/text resume or paste at least 50 characters of resume text.");
      return;
    }

    startImportBtn.disabled = true;
    importSpinner.classList.remove("hidden");

    try {
      const res = await chrome.runtime.sendMessage({
        action: "parseResumeToProfile",
        resumeText: text,
        resumeFile: pendingResumeFile,
      });

      if (res && res.profile) {
        pendingExtractedProfile = res.profile;
        renderImportDiff(pendingExtractedProfile);
        importModalTitle.textContent = "Review Extracted Profile";
        importInputStep.classList.add("hidden");
        importReviewStep.classList.remove("hidden");
        startImportBtn.classList.add("hidden");
        backToImportInputBtn.classList.remove("hidden");
        confirmImportMergeBtn.classList.remove("hidden");
      } else {
        showImportError("Could not extract profile details: " + (res?.error || "Unknown error"));
      }
    } catch (err) {
      showImportError("Extraction error: " + err.message);
    } finally {
      startImportBtn.disabled = false;
      importSpinner.classList.add("hidden");
    }
  });

  confirmImportMergeBtn.addEventListener("click", async () => {
    if (!pendingExtractedProfile) return;

    const selection = { stats: true };
    importDiffList.querySelectorAll("input[type='checkbox'][data-section]").forEach((chk) => {
      selection[chk.getAttribute("data-section")] = chk.checked;
    });
    importDiffList.querySelectorAll("select[data-mode-for]").forEach((sel) => {
      selection[`${sel.getAttribute("data-mode-for")}Mode`] = sel.value;
    });

    const previousSnapshot = JSON.parse(JSON.stringify(currentProfile || {}));
    currentProfile = mergeExtractedProfile(currentProfile, pendingExtractedProfile, selection);

    populateVisualForm(currentProfile);
    profileText.value = JSON.stringify(currentProfile, null, 2);
    await chrome.storage.local.set({ [K.PROFILE]: currentProfile });
    resumeImportModal.classList.add("hidden");

    showToast("Profile updated from resume ✓", {
      actionLabel: "Undo import",
      onAction: async () => {
        currentProfile = previousSnapshot;
        populateVisualForm(previousSnapshot);
        profileText.value = JSON.stringify(previousSnapshot, null, 2);
        await chrome.storage.local.set({ [K.PROFILE]: previousSnapshot });
        showToast("Import undone — previous profile restored");
      },
    });
  });
}

// ---------- Application Tracker ----------
function setupTracker() {
  trackerSearch.addEventListener("input", filterAndRenderApps);
  trackerStatusFilter.addEventListener("change", filterAndRenderApps);

  addAppBtn.addEventListener("click", () => {
    openAppModal();
  });

  closeAppModalBtn.addEventListener("click", () => appEditModal.classList.add("hidden"));
  cancelAppBtn.addEventListener("click", () => appEditModal.classList.add("hidden"));

  saveAppRecordBtn.addEventListener("click", async () => {
    const comp = appCompany.value.trim();
    const role = appRole.value.trim();
    if (!comp || !role) {
      alert("Company Name and Job Title are required.");
      return;
    }

    const appRecord = {
      id: editAppId.value || "app_" + Date.now(),
      company: comp,
      role: role,
      status: appStatus.value,
      appliedDate: appDate.value || new Date().toISOString().split("T")[0],
      followUpDate: appFollowUp.value || "",
      salary: appSalary.value.trim(),
      jobUrl: appJobUrl.value.trim(),
      notes: appNotes.value.trim(),
      lastUpdated: new Date().toISOString(),
    };

    const idx = applications.findIndex((a) => a.id === appRecord.id);
    if (idx >= 0) {
      applications[idx] = appRecord;
    } else {
      applications.unshift(appRecord);
    }

    await chrome.storage.local.set({ [K.APPLICATIONS]: applications });
    appEditModal.classList.add("hidden");
    renderApplications(applications);
    showToast("Application saved");
  });

  exportAppsBtn.addEventListener("click", () => {
    if (applications.length === 0) {
      showToast("No applications to export");
      return;
    }
    const headers = ["Company", "Role", "Status", "Date Applied", "Follow Up", "Salary", "URL", "Notes"];
    const rows = applications.map((a) => [
      `"${(a.company || "").replace(/"/g, '""')}"`,
      `"${(a.role || "").replace(/"/g, '""')}"`,
      `"${a.status || "Applied"}"`,
      `"${a.appliedDate || ""}"`,
      `"${a.followUpDate || ""}"`,
      `"${(a.salary || "").replace(/"/g, '""')}"`,
      `"${(a.jobUrl || "").replace(/"/g, '""')}"`,
      `"${(a.notes || "").replace(/"/g, '""')}"`,
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `jobfill_applications_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  });
}

function openAppModal(existing = null) {
  if (existing) {
    appModalTitle.textContent = "Edit Application";
    editAppId.value = existing.id;
    appCompany.value = existing.company || "";
    appRole.value = existing.role || "";
    appStatus.value = existing.status || "Applied";
    appDate.value = existing.appliedDate ? existing.appliedDate.split("T")[0] : "";
    appFollowUp.value = existing.followUpDate || "";
    appSalary.value = existing.salary || "";
    appJobUrl.value = existing.jobUrl || "";
    appNotes.value = existing.notes || "";
  } else {
    appModalTitle.textContent = "New Job Application";
    editAppId.value = "";
    appCompany.value = "";
    appRole.value = "";
    appStatus.value = "Applied";
    appDate.value = new Date().toISOString().split("T")[0];
    appFollowUp.value = "";
    appSalary.value = "";
    appJobUrl.value = "";
    appNotes.value = "";
  }
  appEditModal.classList.remove("hidden");
}

function renderApplications(list) {
  applications = list || [];
  updateTrackerMetrics(applications);
  filterAndRenderApps();
}

function updateTrackerMetrics(list) {
  totalAppsMetric.textContent = list.length;
  appliedAppsMetric.textContent = list.filter((a) => a.status === "Applied").length;
  interviewingAppsMetric.textContent = list.filter((a) => a.status === "Interviewing").length;
  offeredAppsMetric.textContent = list.filter((a) => a.status === "Offered").length;
  rejectedAppsMetric.textContent = list.filter((a) => a.status === "Rejected").length;
}

function filterAndRenderApps() {
  const query = (trackerSearch.value || "").toLowerCase().trim();
  const statusFilter = trackerStatusFilter.value;

  const filtered = applications.filter((app) => {
    const matchesQuery =
      !query ||
      (app.company && app.company.toLowerCase().includes(query)) ||
      (app.role && app.role.toLowerCase().includes(query));
    const matchesStatus = statusFilter === "ALL" || app.status === statusFilter;
    return matchesQuery && matchesStatus;
  });

  appsTableBody.innerHTML = "";
  if (filtered.length === 0) {
    appsTableBody.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: center; color: var(--text-dim); padding: 30px;">
          ${applications.length === 0 ? "No applications recorded yet." : "No applications match your filter."}
        </td>
      </tr>
    `;
    return;
  }

  filtered.forEach((app) => {
    const tr = document.createElement("tr");
    const statusClass = `status-${(app.status || "applied").toLowerCase()}`;
    const dateStr = app.appliedDate ? app.appliedDate.split("T")[0] : "-";
    const followUpStr = app.followUpDate || "-";

    tr.innerHTML = `
      <td style="font-weight: 600; color: #fff;">
        ${escapeHtml(app.company)}
        ${app.jobUrl ? `<a href="${escapeHtml(app.jobUrl)}" target="_blank" rel="noopener" style="color: var(--text-dim); margin-left: 4px; font-size: 11px;">↗</a>` : ""}
      </td>
      <td>${escapeHtml(app.role)}</td>
      <td style="color: var(--text-muted);">${dateStr}</td>
      <td>
        <select class="status-badge ${statusClass} app-status-select" data-id="${app.id}" style="border: none; cursor: pointer; outline: none; background: transparent;">
          <option value="Applied" ${app.status === "Applied" ? "selected" : ""}>Applied</option>
          <option value="Interviewing" ${app.status === "Interviewing" ? "selected" : ""}>Interviewing</option>
          <option value="Offered" ${app.status === "Offered" ? "selected" : ""}>Offered</option>
          <option value="Rejected" ${app.status === "Rejected" ? "selected" : ""}>Rejected</option>
          <option value="Wishlist" ${app.status === "Wishlist" ? "selected" : ""}>Wishlist</option>
        </select>
      </td>
      <td style="color: var(--text-muted);">${followUpStr}</td>
      <td>
        <div style="display: flex; gap: 8px;">
          <button class="btn-subtle edit-app-btn" data-id="${app.id}" style="padding: 2px 8px; font-size: 11px;">Edit</button>
          <button class="btn-subtle text-danger delete-app-btn" data-id="${app.id}" style="padding: 2px 8px; font-size: 11px;">Delete</button>
        </div>
      </td>
    `;
    appsTableBody.appendChild(tr);
  });

  appsTableBody.querySelectorAll(".app-status-select").forEach((sel) => {
    sel.addEventListener("change", async (e) => {
      const id = e.target.getAttribute("data-id");
      const newStatus = e.target.value;
      const app = applications.find((a) => a.id === id);
      if (app) {
        app.status = newStatus;
        await chrome.storage.local.set({ [K.APPLICATIONS]: applications });
        updateTrackerMetrics(applications);
        showToast(`Status updated to ${newStatus}`);
      }
    });
  });

  appsTableBody.querySelectorAll(".edit-app-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const app = applications.find((a) => a.id === id);
      if (app) openAppModal(app);
    });
  });

  appsTableBody.querySelectorAll(".delete-app-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (confirm("Delete this application record?")) {
        applications = applications.filter((a) => a.id !== id);
        await chrome.storage.local.set({ [K.APPLICATIONS]: applications });
        renderApplications(applications);
        showToast("Application deleted");
      }
    });
  });
}

// ---------- AI Writing Assistant ----------
function setupWriter() {
  writerLenBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      writerLenBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      selectedWriterLength = btn.getAttribute("data-len");
    });
  });

  generateWritingBtn.addEventListener("click", async () => {
    const comp = writerCompany.value.trim();
    const role = writerRole.value.trim();
    const jobDesc = writerJobDesc.value.trim();
    const q = writerQuestion.value.trim();

    if (!comp && !role && !jobDesc) {
      setStatus(writerStatus, "Please provide company, role, or job description.", "error");
      return;
    }

    generateWritingBtn.disabled = true;
    writerSpinner.classList.remove("hidden");
    setStatus(writerStatus, "Generating draft with Gemini…", "");

    try {
      const res = await chrome.runtime.sendMessage({
        action: "generateCoverLetter",
        data: {
          mode: writerMode.value,
          company: comp,
          role: role,
          jobDescription: jobDesc,
          tone: writerTone.value,
          length: selectedWriterLength,
          customPrompt: q,
          profile: currentProfile,
        },
      });

      if (res && res.result) {
        writerOutputText.value = res.result;
        writerOutputCard.classList.remove("hidden");
        updateWordCount(res.result);
        setStatus(writerStatus, "Generated successfully ✓", "ok");
      } else {
        setStatus(writerStatus, `Error: ${res?.error || "Generation failed"}`, "error");
      }
    } catch (err) {
      setStatus(writerStatus, `Error: ${err.message}`, "error");
    } finally {
      generateWritingBtn.disabled = false;
      writerSpinner.classList.add("hidden");
    }
  });

  copyWriterBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(writerOutputText.value);
      showToast("Draft copied to clipboard ✓");
    } catch (_) {
      showToast("Copy failed");
    }
  });

  saveDraftBtn.addEventListener("click", async () => {
    const draft = writerOutputText.value.trim();
    if (!draft) return;
    const { [K.COVER_LETTERS]: drafts } = await chrome.storage.local.get(K.COVER_LETTERS);
    const list = Array.isArray(drafts) ? drafts : [];
    list.unshift({
      id: "draft_" + Date.now(),
      company: writerCompany.value.trim() || "General",
      role: writerRole.value.trim() || "Cover Letter",
      text: draft,
      date: new Date().toISOString(),
    });
    await chrome.storage.local.set({ [K.COVER_LETTERS]: list.slice(0, 50) });
    showToast("Draft saved to library");
  });

  writerOutputText.addEventListener("input", () => {
    updateWordCount(writerOutputText.value);
  });
}

function updateWordCount(text) {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  writerWordCount.textContent = `${words} words`;
}

// ---------- Resume Dropzone & Management ----------
function setupResumeDropzone() {
  resumeDropzone.addEventListener("click", () => resumeFile.click());

  resumeDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    resumeDropzone.classList.add("dragover");
  });

  resumeDropzone.addEventListener("dragleave", () => {
    resumeDropzone.classList.remove("dragover");
  });

  resumeDropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    resumeDropzone.classList.remove("dragover");
    if (e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type === "application/pdf") {
        resumeFile.files = e.dataTransfer.files;
        handleFileSelected(file);
      } else {
        showToast("Please select a PDF file");
      }
    }
  });

  resumeFile.addEventListener("change", () => {
    if (resumeFile.files.length > 0) {
      handleFileSelected(resumeFile.files[0]);
    }
  });
}

function handleFileSelected(file) {
  if (!resumeRole.value.trim()) {
    const clean = file.name.replace(/\.pdf$/i, "").replace(/[-_]/g, " ");
    resumeRole.value = clean;
    resumeRole.focus();
  }
}

addResumeBtn.addEventListener("click", async () => {
  const role = resumeRole.value.trim();
  const file = resumeFile.files[0];
  if (!role || !file) {
    setStatus(resumeStatus, "Please provide a target role and choose a PDF", "error");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    setStatus(resumeStatus, "PDF exceeds 5 MB limit", "error");
    return;
  }

  const reader = new FileReader();
  reader.onload = async (e) => {
    const data = e.target.result;
    resumes.push({
      id: "resume_" + Date.now(),
      role: role,
      filename: file.name,
      fileSize: formatBytes(file.size),
      dateAdded: new Date().toISOString(),
      data: data,
    });

    try {
      await chrome.storage.local.set({ [K.RESUMES]: resumes });
      renderResumes(resumes);
      resumeRole.value = "";
      resumeFile.value = "";
      setStatus(resumeStatus, "Resume added ✓", "ok");
      showToast("Resume uploaded successfully");
    } catch (err) {
      setStatus(resumeStatus, "Error saving: " + err.message, "error");
    }
  };
  reader.readAsDataURL(file);
});

function renderResumes(list) {
  resumes = list || [];
  resumeList.innerHTML = "";

  if (resumes.length === 0) {
    resumeList.innerHTML = `<li style="color: var(--text-dim); font-size: 12px; padding: 6px 0;">No resumes attached yet</li>`;
    return;
  }

  resumes.forEach((r, idx) => {
    const li = document.createElement("li");
    li.className = "resume-row";
    li.innerHTML = `
      <div class="resume-meta">
        <span class="resume-badge">PDF</span>
        <span class="resume-role">${escapeHtml(r.role)}</span>
        <span class="resume-filename">(${escapeHtml(r.filename)})</span>
      </div>
      <div class="resume-actions">
        <button class="resume-btn preview-btn" data-idx="${idx}">Preview</button>
        <button class="resume-btn remove-btn text-danger" data-idx="${idx}">Remove</button>
      </div>
    `;
    resumeList.appendChild(li);
  });

  resumeList.querySelectorAll(".remove-btn").forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const idx = e.target.getAttribute("data-idx");
      resumes.splice(idx, 1);
      await chrome.storage.local.set({ [K.RESUMES]: resumes });
      renderResumes(resumes);
      showToast("Resume removed");
    });
  });

  resumeList.querySelectorAll(".preview-btn").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const idx = e.target.getAttribute("data-idx");
      const r = resumes[idx];
      if (r && r.data) {
        const win = window.open();
        win.document.write(
          `<iframe src="${r.data}" frameborder="0" style="border:0; top:0; left:0; bottom:0; right:0; width:100%; height:100%;" allowfullscreen></iframe>`
        );
      }
    });
  });
}

// ---------- Model Tuning Handlers ----------
saveModelsBtn.addEventListener("click", async () => {
  await chrome.storage.local.set({
    [K.MAPPING_MODEL]: mappingModelInput.value.trim() || JOBFILL_DEFAULTS.MAPPING_MODEL,
    [K.WRITING_MODEL]: writingModelInput.value.trim() || JOBFILL_DEFAULTS.WRITING_MODEL,
  });
  setStatus(modelStatus, "Saved ✓", "ok");
  showToast("Model settings saved");
});

// ---------- Memory Handlers ----------
viewMemoryBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("memory.html") });
});

// ---------- Utilities ----------
function setStatus(el, msg, type = "") {
  el.textContent = msg;
  el.className = `inline-status ${type}`;
}

function showToast(msg, actionObj = null) {
  toast.innerHTML = "";
  const textSpan = document.createElement("span");
  textSpan.textContent = msg;
  toast.appendChild(textSpan);

  let duration = 2500;
  if (actionObj && actionObj.actionLabel && typeof actionObj.onAction === "function") {
    duration = 6500;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "toast-undo-btn";
    btn.textContent = actionObj.actionLabel;
    btn.addEventListener("click", async () => {
      clearTimeout(toastTimer);
      toast.classList.add("hidden");
      await actionObj.onAction();
    });
    toast.appendChild(btn);
  }

  toast.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
  }, duration);
}

function formatBytes(bytes) {
  if (!+bytes) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
