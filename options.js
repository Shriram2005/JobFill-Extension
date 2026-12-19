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
const profName = document.getElementById("profName");
const profTitle = document.getElementById("profTitle");
const profEmail = document.getElementById("profEmail");
const profPhone = document.getElementById("profPhone");
const profLocation = document.getElementById("profLocation");
const profStatus = document.getElementById("profStatus");
const profAddress = document.getElementById("profAddress");
const profCity = document.getElementById("profCity");
const profState = document.getElementById("profState");
const profCountry = document.getElementById("profCountry");
const profZip = document.getElementById("profZip");
const profLinkedin = document.getElementById("profLinkedin");
const profGithub = document.getElementById("profGithub");
const profWebsite = document.getElementById("profWebsite");
const profTelegram = document.getElementById("profTelegram");
const profSummary = document.getElementById("profSummary");
const profExpYears = document.getElementById("profExpYears");
const profProjects = document.getElementById("profProjects");
const profTechSkills = document.getElementById("profTechSkills");
const profCoreSkills = document.getElementById("profCoreSkills");
const visualStructuredSummary = document.getElementById("visualStructuredSummary");
const saveVisualProfileBtn = document.getElementById("saveVisualProfileBtn");
const visualProfileStatus = document.getElementById("visualProfileStatus");
const structuredItemModal = document.getElementById("structuredItemModal");
const structuredModalTitle = document.getElementById("structuredModalTitle");
const structuredModalBody = document.getElementById("structuredModalBody");
const closeStructuredModalBtn = document.getElementById("closeStructuredModalBtn");
const cancelStructuredBtn = document.getElementById("cancelStructuredBtn");
const saveStructuredItemBtn = document.getElementById("saveStructuredItemBtn");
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
const draftAppsMetric = document.getElementById("draftAppsMetric");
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
let toastTimer = null;

document.addEventListener("DOMContentLoaded", async () => {
  setupNavigation();
  setupEyeToggle();
  setupPhotoUpload();
  setupResumeDropzone();
  for (const zone of [resumeDropzone, resumeImportDropzone]) {
    zone.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        zone.click();
      }
    });
  }
  setupPresetPills();
  setupTracker();
  setupWriter();
  setupResumeImport();
  setupStructuredEditor();
  await loadExisting();
});

// ---------- Navigation ----------
function setupNavigation() {
  function syncLocation() {
    const target = window.location.hash.slice(1);
    switchTab(Array.from(tabPanes).some(pane => pane.id === target) ? target : "tab-general");
  }
  syncLocation();
  window.addEventListener("hashchange", syncLocation);
  navItems.forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      window.location.hash = targetTab;
    });
  });
}

function switchTab(tabId) {
  navItems.forEach((item) => {
    const selected = item.dataset.tab === tabId;
    item.classList.toggle("active", selected);
    if (selected) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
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
    const res = await chrome.runtime.sendMessage({
      action: "testApiKey",
      apiKey: key,
      model: mappingModelInput.value.trim(),
    });
    if (res && res.ok) {
      const modelLabel = res.modelUsed ? ` (${res.modelUsed})` : "";
      setStatus(keyStatus, `Connection verified${modelLabel} ✓`, "ok");
      showToast(`Gemini API connection successful${modelLabel}`);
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
let editingStructuredCtx = null; // { section: 'experience'|'education'|'projects', index: number | null }

function renderStructuredSummary(profile) {
  if (!visualStructuredSummary) return;

  const sections = [
    {
      key: "experience",
      title: "Experience",
      addLabel: "+ Add Experience",
      emptyText: "No experience added yet.",
      format: (e) =>
        `${escapeHtml(e.role || "Role")} at ${escapeHtml(e.company || "Company")}${e.duration ? ` (${escapeHtml(e.duration)})` : ""}`,
    },
    {
      key: "education",
      title: "Education",
      addLabel: "+ Add Education",
      emptyText: "No education added yet.",
      format: (ed) =>
        `${escapeHtml(ed.degree || "Degree")} — ${escapeHtml(ed.institution || "Institution")}${ed.duration ? ` (${escapeHtml(ed.duration)})` : ""}`,
    },
    {
      key: "projects",
      title: "Projects",
      addLabel: "+ Add Project",
      emptyText: "No projects added yet.",
      format: (p) => escapeHtml(p.title || "Project"),
    },
  ];

  visualStructuredSummary.innerHTML = sections
    .map((sec) => {
      const items = Array.isArray(profile[sec.key]) ? profile[sec.key] : [];
      const rowsHtml =
        items.length === 0
          ? `<div class="field-desc" style="margin-bottom: 0;">${sec.emptyText}</div>`
          : items
              .map(
                (item, idx) => `
                  <div class="structured-item-row">
                    <span class="structured-item-text">• ${sec.format(item)}</span>
                    <div class="structured-item-actions">
                      <button type="button" class="btn-subtle structured-edit-btn" data-section="${sec.key}" data-idx="${idx}">Edit</button>
                      <button type="button" class="btn-subtle text-danger structured-delete-btn" data-section="${sec.key}" data-idx="${idx}">Delete</button>
                    </div>
                  </div>
                `
              )
              .join("");

      return `
        <div class="structured-summary-group">
          <div class="structured-group-header">
            <span class="structured-summary-group-title">${sec.title} (${items.length})</span>
            <button type="button" class="btn-subtle structured-add-btn" data-section="${sec.key}">${sec.addLabel}</button>
          </div>
          <div class="structured-items-list">${rowsHtml}</div>
        </div>
      `;
    })
    .join("");
}

function openStructuredModal(section, index = null) {
  editingStructuredCtx = { section, index };
  const list = Array.isArray(currentProfile[section]) ? currentProfile[section] : [];
  const item = index !== null && list[index] ? list[index] : {};
  const isEdit = index !== null;

  if (section === "experience") {
    structuredModalTitle.textContent = isEdit ? "Edit Experience" : "Add Experience";
    structuredModalBody.innerHTML = `
      <div class="grid-2">
        <div class="field">
          <label for="stExpRole">Role / Job Title *</label>
          <input type="text" id="stExpRole" value="${escapeHtml(item.role || "")}" placeholder="e.g. Senior Frontend Developer" />
        </div>
        <div class="field">
          <label for="stExpCompany">Company *</label>
          <input type="text" id="stExpCompany" value="${escapeHtml(item.company || "")}" placeholder="e.g. Apex Cloud Systems" />
        </div>
      </div>
      <div class="grid-2" style="margin-top: 12px;">
        <div class="field">
          <label for="stExpDuration">Duration</label>
          <input type="text" id="stExpDuration" value="${escapeHtml(item.duration || "")}" placeholder="e.g. Jan 2023 - Present" />
        </div>
        <div class="field">
          <label for="stExpLocation">Location</label>
          <input type="text" id="stExpLocation" value="${escapeHtml(item.location || "")}" placeholder="e.g. San Francisco, CA (Remote)" />
        </div>
      </div>
      <div class="field" style="margin-top: 12px;">
        <label for="stExpTech">Technologies Used (comma separated)</label>
        <input type="text" id="stExpTech" value="${escapeHtml((item.technologies_used || []).join(", "))}" placeholder="React, TypeScript, Node.js" />
      </div>
      <div class="field" style="margin-top: 12px;">
        <label for="stExpAchievements">Key Achievements (one per line)</label>
        <textarea id="stExpAchievements" rows="4" placeholder="Led a team of 4 engineers...">${escapeHtml((item.key_achievements || []).join("\n"))}</textarea>
      </div>
    `;
  } else if (section === "education") {
    structuredModalTitle.textContent = isEdit ? "Edit Education" : "Add Education";
    structuredModalBody.innerHTML = `
      <div class="field">
        <label for="stEduDegree">Degree / Certificate *</label>
        <input type="text" id="stEduDegree" value="${escapeHtml(item.degree || "")}" placeholder="e.g. B.S. in Computer Science" />
      </div>
      <div class="field" style="margin-top: 12px;">
        <label for="stEduInstitution">Institution / University *</label>
        <input type="text" id="stEduInstitution" value="${escapeHtml(item.institution || "")}" placeholder="e.g. University of California, Berkeley" />
      </div>
      <div class="grid-2" style="margin-top: 12px;">
        <div class="field">
          <label for="stEduDuration">Duration</label>
          <input type="text" id="stEduDuration" value="${escapeHtml(item.duration || "")}" placeholder="e.g. 2017 - 2021" />
        </div>
        <div class="field">
          <label for="stEduGrade">Grade / GPA</label>
          <input type="text" id="stEduGrade" value="${escapeHtml(item.grade || "")}" placeholder="e.g. 3.8 GPA" />
        </div>
      </div>
      <div class="grid-2" style="margin-top: 12px;">
        <div class="field">
          <label for="stEduField">Field of Study</label>
          <input type="text" id="stEduField" value="${escapeHtml(item.field_of_study || "")}" placeholder="e.g. Computer Science" />
        </div>
        <div class="field">
          <label for="stEduLocation">Location</label>
          <input type="text" id="stEduLocation" value="${escapeHtml(item.location || "")}" placeholder="e.g. Berkeley, CA" />
        </div>
      </div>
    `;
  } else if (section === "projects") {
    structuredModalTitle.textContent = isEdit ? "Edit Project" : "Add Project";
    structuredModalBody.innerHTML = `
      <div class="field">
        <label for="stProjTitle">Project Title *</label>
        <input type="text" id="stProjTitle" value="${escapeHtml(item.title || "")}" placeholder="e.g. CloudMetrics — Monitoring Dashboard" />
      </div>
      <div class="field" style="margin-top: 12px;">
        <label for="stProjLink">Project URL</label>
        <input type="url" id="stProjLink" value="${escapeHtml(item.link || "")}" placeholder="https://github.com/..." />
      </div>
      <div class="field" style="margin-top: 12px;">
        <label for="stProjTech">Technologies (comma separated)</label>
        <input type="text" id="stProjTech" value="${escapeHtml((item.technologies || []).join(", "))}" placeholder="React, Go, Docker" />
      </div>
      <div class="field" style="margin-top: 12px;">
        <label for="stProjDesc">Description</label>
        <textarea id="stProjDesc" rows="3" placeholder="Brief description of what you built and its impact...">${escapeHtml(item.description || "")}</textarea>
      </div>
    `;
  }

  structuredItemModal.classList.remove("hidden");
}

function setupStructuredEditor() {
  if (!visualStructuredSummary) return;

  visualStructuredSummary.addEventListener("click", async (e) => {
    const addBtn = e.target.closest(".structured-add-btn");
    if (addBtn) {
      openStructuredModal(addBtn.getAttribute("data-section"), null);
      return;
    }

    const editBtn = e.target.closest(".structured-edit-btn");
    if (editBtn) {
      const section = editBtn.getAttribute("data-section");
      const idx = Number(editBtn.getAttribute("data-idx"));
      openStructuredModal(section, idx);
      return;
    }

    const deleteBtn = e.target.closest(".structured-delete-btn");
    if (deleteBtn) {
      const section = deleteBtn.getAttribute("data-section");
      const idx = Number(deleteBtn.getAttribute("data-idx"));
      if (!confirm("Delete this entry from your profile?")) return;
      if (Array.isArray(currentProfile[section])) {
        currentProfile[section].splice(idx, 1);
        await chrome.storage.local.set({ [K.PROFILE]: currentProfile });
        renderStructuredSummary(currentProfile);
        showToast("Entry removed");
      }
    }
  });

  closeStructuredModalBtn.addEventListener("click", () => structuredItemModal.classList.add("hidden"));
  cancelStructuredBtn.addEventListener("click", () => structuredItemModal.classList.add("hidden"));

  saveStructuredItemBtn.addEventListener("click", async () => {
    if (!editingStructuredCtx) return;
    const { section, index } = editingStructuredCtx;
    let newItem = null;

    if (section === "experience") {
      const role = document.getElementById("stExpRole").value.trim();
      const company = document.getElementById("stExpCompany").value.trim();
      if (!role || !company) {
        alert("Role and Company are required.");
        return;
      }
      newItem = {
        role,
        company,
        duration: document.getElementById("stExpDuration").value.trim(),
        location: document.getElementById("stExpLocation").value.trim(),
        technologies_used: document.getElementById("stExpTech").value.split(",").map((s) => s.trim()).filter(Boolean),
        key_achievements: document.getElementById("stExpAchievements").value.split("\n").map((s) => s.trim()).filter(Boolean),
      };
    } else if (section === "education") {
      const degree = document.getElementById("stEduDegree").value.trim();
      const institution = document.getElementById("stEduInstitution").value.trim();
      if (!degree || !institution) {
        alert("Degree and Institution are required.");
        return;
      }
      const existing = index !== null && Array.isArray(currentProfile.education) ? currentProfile.education[index] : null;
      newItem = {
        ...(existing || {}),
        degree,
        institution,
        duration: document.getElementById("stEduDuration").value.trim(),
        grade: document.getElementById("stEduGrade").value.trim(),
        field_of_study: document.getElementById("stEduField").value.trim(),
        location: document.getElementById("stEduLocation").value.trim(),
      };
    } else if (section === "projects") {
      const title = document.getElementById("stProjTitle").value.trim();
      if (!title) {
        alert("Project Title is required.");
        return;
      }
      newItem = {
        title,
        link: document.getElementById("stProjLink").value.trim(),
        technologies: document.getElementById("stProjTech").value.split(",").map((s) => s.trim()).filter(Boolean),
        description: document.getElementById("stProjDesc").value.trim(),
      };
    }

    if (!newItem) return;
    currentProfile[section] = Array.isArray(currentProfile[section]) ? currentProfile[section] : [];
    if (index !== null && index >= 0 && index < currentProfile[section].length) {
      currentProfile[section][index] = newItem;
    } else {
      currentProfile[section].unshift(newItem);
    }

    await chrome.storage.local.set({ [K.PROFILE]: currentProfile });
    renderStructuredSummary(currentProfile);
    structuredItemModal.classList.add("hidden");
    showToast(index !== null ? "Entry updated ✓" : "Entry added ✓");
  });
}

function populateVisualForm(profile) {
  const p = profile.personal_info || {};
  profName.value = p.name || "";
  profTitle.value = p.title || "";
  profEmail.value = p.email || "";
  profPhone.value = p.phone || "";
  profLocation.value = p.location || "";
  profStatus.value = p.status || "";
  if (profAddress) profAddress.value = p.address || "";
  if (profCity) profCity.value = p.city || "";
  if (profState) profState.value = p.state || "";
  if (profCountry) profCountry.value = p.country || "";
  if (profZip) profZip.value = p.zip || "";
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

  renderStructuredSummary(profile);
}

function syncVisualFormToProfile() {
  currentProfile.personal_info = currentProfile.personal_info || {};
  currentProfile.personal_info.name = profName.value.trim();
  currentProfile.personal_info.title = profTitle.value.trim();
  currentProfile.personal_info.email = profEmail.value.trim();
  currentProfile.personal_info.phone = profPhone.value.trim();
  currentProfile.personal_info.location = profLocation.value.trim();
  currentProfile.personal_info.status = profStatus.value.trim();
  if (profAddress) currentProfile.personal_info.address = profAddress.value.trim();
  if (profCity) currentProfile.personal_info.city = profCity.value.trim();
  if (profState) currentProfile.personal_info.state = profState.value.trim();
  if (profCountry) currentProfile.personal_info.country = profCountry.value.trim();
  if (profZip) currentProfile.personal_info.zip = profZip.value.trim();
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
}

saveVisualProfileBtn.addEventListener("click", async () => {
  syncVisualFormToProfile();
  await chrome.storage.local.set({ [K.PROFILE]: currentProfile });
  setStatus(visualProfileStatus, "Saved ✓", "ok");
  showToast("Profile saved successfully");
});

function mergeExtractedProfile(current, extracted, selection) {
  const next = JSON.parse(JSON.stringify(current || {}));

  if (extracted.personal_info && typeof extracted.personal_info === "object") {
    const allowedPersonal = selection.personalFields instanceof Set ? selection.personalFields : null;
    if (allowedPersonal ? allowedPersonal.size > 0 : selection.personal_info) {
      next.personal_info = { ...(next.personal_info || {}) };
      for (const [key, val] of Object.entries(extracted.personal_info)) {
        if (allowedPersonal && !allowedPersonal.has(key)) continue;
        if (typeof val === "string" && val.trim() !== "") {
          next.personal_info[key] = val.trim();
        }
      }
    }
  }

  if (selection.summary && typeof extracted.summary === "string" && extracted.summary.trim() !== "") {
    next.summary = extracted.summary.trim();
  }

  if (extracted.skills && typeof extracted.skills === "object") {
    next.skills = next.skills || {};
    const useTech = selection.technologies !== undefined ? selection.technologies : selection.skills;
    const useCore = selection.core_competencies !== undefined ? selection.core_competencies : selection.skills;
    if (useTech && Array.isArray(extracted.skills.technologies)) {
      const incomingTech = extracted.skills.technologies.filter(Boolean);
      next.skills.technologies =
        selection.technologiesMode === "replace"
          ? incomingTech
          : Array.from(new Set([...(next.skills.technologies || []), ...incomingTech]));
    }
    if (useCore && Array.isArray(extracted.skills.core_competencies)) {
      const incomingCore = extracted.skills.core_competencies.filter(Boolean);
      next.skills.core_competencies =
        selection.core_competenciesMode === "replace"
          ? incomingCore
          : Array.from(new Set([...(next.skills.core_competencies || []), ...incomingCore]));
    }
  }

  const mergeArraySection = (key, selectedIndices, mode, dedupeFn) => {
    const rawIncoming = Array.isArray(extracted[key]) ? extracted[key] : [];
    const incoming =
      selectedIndices instanceof Set
        ? rawIncoming.filter((_, idx) => selectedIndices.has(idx))
        : rawIncoming;
    if (incoming.length === 0) return;
    if (mode === "replace" || !Array.isArray(next[key]) || next[key].length === 0) {
      next[key] = incoming;
    } else {
      const existingKeys = new Set(next[key].map(dedupeFn));
      const uniqueNew = incoming.filter((item) => !existingKeys.has(dedupeFn(item)));
      next[key] = [...uniqueNew, ...next[key]];
    }
  };

  if (selection.experience || selection.experienceItems instanceof Set) {
    mergeArraySection("experience", selection.experienceItems, selection.experienceMode || "merge", (e) =>
      `${(e.company || "").toLowerCase()}|${(e.role || "").toLowerCase()}|${(e.duration || "").toLowerCase()}`
    );
  }

  if (selection.education || selection.educationItems instanceof Set) {
    mergeArraySection("education", selection.educationItems, selection.educationMode || "merge", (ed) =>
      `${(ed.institution || "").toLowerCase()}|${(ed.degree || "").toLowerCase()}`
    );
  }

  if (selection.projects || selection.projectsItems instanceof Set) {
    mergeArraySection("projects", selection.projectsItems, selection.projectsMode || "merge", (p) =>
      `${(p.title || "").toLowerCase()}`
    );
  }

  if (extracted.stats && typeof extracted.stats === "object") {
    const allowedStats = selection.statFields instanceof Set ? selection.statFields : null;
    if (allowedStats ? allowedStats.size > 0 : selection.stats) {
      next.stats = { ...(next.stats || {}) };
      for (const [key, val] of Object.entries(extracted.stats)) {
        if (allowedStats && !allowedStats.has(key)) continue;
        if (val !== undefined && val !== null && String(val).trim() !== "") {
          next.stats[key] = String(val).trim();
        }
      }
    }
  }

  return next;
}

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
          const isReplacing = Boolean(oldVal && oldVal !== v);
          return `<label class="diff-field-item">
            <input type="checkbox" data-personal-field="${escapeHtml(k)}" checked />
            <div class="diff-field-content">
              <span class="diff-key">${escapeHtml(k)}${isReplacing ? " (replace)" : ""}</span>
              ${isReplacing ? `<span class="diff-old">${escapeHtml(oldVal)}</span><span>→</span>` : ""}
              <span class="diff-new">${escapeHtml(v)}</span>
            </div>
          </label>`;
        })
        .join("");
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <span style="font-weight: 600; font-size: 12.5px; color: var(--text-main);">Personal Info (${personalDiffs.length} field${personalDiffs.length === 1 ? "" : "s"})</span>
          </div>
          <div class="diff-rows">${rowsHtml}</div>
        </div>
      `);
    }

    if (typeof extracted.summary === "string" && extracted.summary.trim() !== "") {
      const curSummary = (currentProfile.summary || "").trim();
      const newSummary = extracted.summary.trim();
      const isReplacing = Boolean(curSummary && curSummary !== newSummary);
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-field="summary" checked />
              <span>${isReplacing ? "Replace Professional Summary" : "Professional Summary"}</span>
            </label>
          </div>
          <div class="diff-rows">
            ${isReplacing ? `<div class="diff-row"><span class="diff-old">${escapeHtml(curSummary.slice(0, 140))}${curSummary.length > 140 ? "…" : ""}</span></div>` : ""}
            <div class="diff-row"><span class="diff-new">${escapeHtml(newSummary.slice(0, 220))}${newSummary.length > 220 ? "…" : ""}</span></div>
          </div>
        </div>
      `);
    }

    const extTech = (extracted.skills && Array.isArray(extracted.skills.technologies) ? extracted.skills.technologies : []).filter(Boolean);
    const extCore = (extracted.skills && Array.isArray(extracted.skills.core_competencies) ? extracted.skills.core_competencies : []).filter(Boolean);
    if (extTech.length > 0) {
      const existingTech = new Set((currentProfile.skills?.technologies || []).map((s) => s.toLowerCase()));
      const newCount = extTech.filter((s) => !existingTech.has(s.toLowerCase())).length;
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-field="technologies" checked />
              <span>Technologies (${newCount} new, ${extTech.length} extracted)</span>
            </label>
            ${existingTech.size > 0 ? `
              <select class="select-filter diff-mode-select" data-mode-for="technologies">
                <option value="merge">Merge with existing (${existingTech.size})</option>
                <option value="replace">Replace existing</option>
              </select>
            ` : ""}
          </div>
          <div>${extTech.slice(0, 16).map((s) => `<span class="diff-tag-new">${!existingTech.has(s.toLowerCase()) ? "+ " : ""}${escapeHtml(s)}</span>`).join("")}${extTech.length > 16 ? `<span class="field-desc"> +${extTech.length - 16} more</span>` : ""}</div>
        </div>
      `);
    }
    if (extCore.length > 0) {
      const existingCore = new Set((currentProfile.skills?.core_competencies || []).map((s) => s.toLowerCase()));
      const newCount = extCore.filter((s) => !existingCore.has(s.toLowerCase())).length;
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <label class="diff-check-label">
              <input type="checkbox" data-field="core_competencies" checked />
              <span>Core Competencies (${newCount} new, ${extCore.length} extracted)</span>
            </label>
            ${existingCore.size > 0 ? `
              <select class="select-filter diff-mode-select" data-mode-for="core_competencies">
                <option value="merge">Merge with existing (${existingCore.size})</option>
                <option value="replace">Replace existing</option>
              </select>
            ` : ""}
          </div>
          <div>${extCore.slice(0, 12).map((s) => `<span class="diff-tag-new">${!existingCore.has(s.toLowerCase()) ? "+ " : ""}${escapeHtml(s)}</span>`).join("")}${extCore.length > 12 ? `<span class="field-desc"> +${extCore.length - 12} more</span>` : ""}</div>
        </div>
      `);
    }

    const curStats = currentProfile.stats || {};
    const extStats = extracted.stats || {};
    const statDiffs = Object.entries(extStats).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== "");
    if (statDiffs.length > 0) {
      const rowsHtml = statDiffs
        .map(([k, v]) => {
          const valStr = String(v).trim();
          const oldVal = curStats[k] || "";
          const isReplacing = Boolean(oldVal && oldVal !== valStr);
          return `<label class="diff-field-item">
            <input type="checkbox" data-stat-field="${escapeHtml(k)}" checked />
            <div class="diff-field-content">
              <span class="diff-key">${escapeHtml(k)}${isReplacing ? " (replace)" : ""}</span>
              ${isReplacing ? `<span class="diff-old">${escapeHtml(oldVal)}</span><span>→</span>` : ""}
              <span class="diff-new">${escapeHtml(valStr)}</span>
            </div>
          </label>`;
        })
        .join("");
      cards.push(`
        <div class="diff-card">
          <div class="diff-card-header">
            <span style="font-weight: 600; font-size: 12.5px; color: var(--text-main);">Stats</span>
          </div>
          <div class="diff-rows">${rowsHtml}</div>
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
            <span style="font-weight: 600; font-size: 12.5px; color: var(--text-main);">${title} (${items.length} extracted)</span>
            ${existingCount > 0 ? `
              <select class="select-filter diff-mode-select" data-mode-for="${key}">
                <option value="merge">Merge with existing (${existingCount})</option>
                <option value="replace">Replace existing</option>
              </select>
            ` : ""}
          </div>
          <div class="diff-rows">
            ${items.map((item, idx) => `
              <label class="diff-field-item">
                <input type="checkbox" data-item-section="${key}" data-item-idx="${idx}" checked />
                <div class="diff-field-content">
                  <span class="diff-new">${escapeHtml(formatter(item))}</span>
                </div>
              </label>
            `).join("")}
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

    const selection = {
      personalFields: new Set(),
      statFields: new Set(),
      summary: false,
      technologies: false,
      core_competencies: false,
      experienceItems: new Set(),
      educationItems: new Set(),
      projectsItems: new Set(),
    };
    importDiffList.querySelectorAll("input[type='checkbox'][data-personal-field]:checked").forEach((chk) => {
      selection.personalFields.add(chk.getAttribute("data-personal-field"));
    });
    importDiffList.querySelectorAll("input[type='checkbox'][data-stat-field]:checked").forEach((chk) => {
      selection.statFields.add(chk.getAttribute("data-stat-field"));
    });
    importDiffList.querySelectorAll("input[type='checkbox'][data-field]:checked").forEach((chk) => {
      selection[chk.getAttribute("data-field")] = true;
    });
    importDiffList.querySelectorAll("input[type='checkbox'][data-item-section]:checked").forEach((chk) => {
      const sec = chk.getAttribute("data-item-section");
      const idx = Number(chk.getAttribute("data-item-idx"));
      if (selection[`${sec}Items`] instanceof Set) {
        selection[`${sec}Items`].add(idx);
      }
    });
    importDiffList.querySelectorAll("select[data-mode-for]").forEach((sel) => {
      selection[`${sel.getAttribute("data-mode-for")}Mode`] = sel.value;
    });

    const previousSnapshot = JSON.parse(JSON.stringify(currentProfile || {}));
    currentProfile = mergeExtractedProfile(currentProfile, pendingExtractedProfile, selection);

    populateVisualForm(currentProfile);
    await chrome.storage.local.set({ [K.PROFILE]: currentProfile });
    resumeImportModal.classList.add("hidden");

    showToast("Profile updated from resume ✓", {
      actionLabel: "Undo import",
      onAction: async () => {
        currentProfile = previousSnapshot;
        populateVisualForm(previousSnapshot);
        await chrome.storage.local.set({ [K.PROFILE]: previousSnapshot });
        showToast("Import undone — previous profile restored");
      },
    });
  });
}

// ---------- Application Tracker ----------
async function writeTracker(message) {
  try {
    const result = await chrome.runtime.sendMessage(message);
    if (!result?.ok) throw new Error(result?.error || "Could not save change");
    const latest = await chrome.storage.local.get(K.APPLICATIONS);
    renderApplications(latest[K.APPLICATIONS]);
    return true;
  } catch (error) {
    showToast(error.message);
    filterAndRenderApps();
    return false;
  }
}
function setupTracker() {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && changes[K.APPLICATIONS]) renderApplications(changes[K.APPLICATIONS].newValue);
  });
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
      id: editAppId.value || crypto.randomUUID(),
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

    if (!await writeTracker({ action: "logApplication", application: appRecord })) return;
    appEditModal.classList.add("hidden");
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
    const encodedUri = "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent.slice(csvContent.indexOf(",") + 1));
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
  applications = Array.isArray(list) ? list : [];
  const jobs = document.getElementById("writingJob");
  const selected = jobs.value;
  jobs.replaceChildren(new Option("Choose a job", ""));
  for (const job of applications) jobs.add(new Option(job.company + " · " + job.role, job.id));
  jobs.value = selected;
  updateTrackerMetrics(applications);
  filterAndRenderApps();
}

function updateTrackerMetrics(list) {
  totalAppsMetric.textContent = list.length;
  if (draftAppsMetric) draftAppsMetric.textContent = list.filter((a) => a.status === "Draft").length;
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

    const resumeNote = app.selectedResume ? "<br><small>" + escapeHtml(app.selectedResume) + "</small>" : "";
    tr.innerHTML = `
      <td style="font-weight: 600; color: var(--text-main);">
        ${escapeHtml(app.company)}
        ${app.jobUrl ? `<a href="${escapeHtml(app.jobUrl)}" target="_blank" rel="noopener" style="color: var(--text-dim); margin-left: 4px; font-size: 11px;">↗</a>` : ""}
      </td>
      <td>${escapeHtml(app.role)}${resumeNote}</td>
      <td style="color: var(--text-muted);">${dateStr}</td>
      <td>
        <select class="status-badge ${statusClass} app-status-select" data-id="${app.id}" style="border: none; cursor: pointer; outline: none; background: transparent;">
          <option value="Draft" ${app.status === "Draft" ? "selected" : ""}>Draft</option>
          <option value="Applied" ${app.status === "Applied" ? "selected" : ""}>Applied</option>
          <option value="Interviewing" ${app.status === "Interviewing" ? "selected" : ""}>Interviewing</option>
          <option value="Offered" ${app.status === "Offered" ? "selected" : ""}>Offered</option>
          <option value="Rejected" ${app.status === "Rejected" ? "selected" : ""}>Rejected</option>
          <option value="Wishlist" ${app.status === "Wishlist" ? "selected" : ""}>Wishlist</option>
        </select>
      </td>
      <td style="color: var(--text-muted);">${followUpStr}</td>
      <td>
        <div style="display: flex; gap: 6px; flex-wrap: wrap;">
          ${app.status === "Draft" ? `<button class="btn-solid mark-applied-btn" data-id="${app.id}" style="padding: 2px 8px; font-size: 11px;">Mark Applied</button>` : ""}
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
      const app = applications.find((a) => String(a.id) === id);
      if (app) {
        if (!await writeTracker({ action: "logApplication", application: { id, status: newStatus } })) return;
        showToast(`Status updated to ${newStatus}`);
      }
    });
  });

  appsTableBody.querySelectorAll(".mark-applied-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      const today = new Date().toISOString().split("T")[0];
      if (!await writeTracker({ action: "logApplication", application: { id, status: "Applied", appliedDate: today } })) return;
      showToast("Marked as Applied ✓");
    });
  });

  appsTableBody.querySelectorAll(".edit-app-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const app = applications.find((a) => String(a.id) === id);
      if (app) openAppModal(app);
    });
  });

  appsTableBody.querySelectorAll(".delete-app-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      if (confirm("Delete this application record?")) {
        if (!await writeTracker({ action: "deleteApplication", id })) return;
        showToast("Application deleted");
      }
    });
  });
}

// ---------- AI Writing Assistant ----------
function setupWriter() {
  const notes = document.getElementById("writerNotes");
  const revision = document.getElementById("revisionInput");
  const library = document.getElementById("draftLibrary");
  let drafts = [];
  async function refreshLibrary() {
    drafts = (await chrome.storage.local.get(K.COVER_LETTERS))[K.COVER_LETTERS] || [];
    library.replaceChildren(new Option("Choose a draft", ""));
    drafts.forEach((draft, index) => library.add(new Option([draft.company, draft.role, draft.text.slice(0, 40)].filter(Boolean).join(" · "), String(index))));
  }
  function showMode() {
    document.getElementById("revisionRow").classList.toggle("hidden", writerMode.value !== "revise");
  }
  writerMode.onchange = showMode;
  document.getElementById("reviseWriterBtn").onclick = () => {
    revision.value = writerOutputText.value;
    writerMode.value = "revise";
    showMode();
    revision.focus();
  };
  library.onchange = () => {
    if (library.value === "") return;
    const draft = drafts[Number(library.value)];
    writerCompany.value = draft.company || "";
    writerRole.value = draft.role || "";
    writerQuestion.value = draft.question || "";
    writerJobDesc.value = draft.jobDescription || "";
    notes.value = draft.notes || "";
    budget.value = draft.wordLimit || 150;
    revision.value = writerOutputText.value = draft.text;
    writerMode.value = "revise";
    showMode();
    writerOutputCard.classList.remove("hidden");
    updateWordCount(draft.text);
  };
  refreshLibrary();
  document.getElementById("writingJob").onchange = event => {
    const job = applications.find(item => String(item.id) === event.target.value);
    if (job) { writerRole.value = job.role; writerCompany.value = job.company; }
  };
  const budget = document.getElementById("wordBudget");
  budget.oninput = () => updateWordCount(writerOutputText.value);

  generateWritingBtn.addEventListener("click", async () => {
    const comp = writerCompany.value.trim();
    const role = writerRole.value.trim();
    const jobDesc = writerJobDesc.value.trim();
    const q = writerQuestion.value.trim();

    if ((writerMode.value === "question" && !q) || (writerMode.value === "revise" && !revision.value.trim()) || !(comp || role || jobDesc || q || notes.value.trim() || revision.value.trim())) {
      setStatus(writerStatus, "Add the question, draft, or job details for this task.", "error");
      return;
    }

    if (!budget.reportValidity()) return;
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
          wordLimit: budget.valueAsNumber,
          customPrompt: q,
          notes: notes.value.trim(),
          draft: writerMode.value === "revise" ? revision.value.trim() : "",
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
      role: writerRole.value.trim() || writerMode.selectedOptions[0].textContent,
      text: draft,
      notes: notes.value,
      wordLimit: budget.valueAsNumber,
      question: writerQuestion.value,
      jobDescription: writerJobDesc.value,
      date: new Date().toISOString(),
    });
    await chrome.storage.local.set({ [K.COVER_LETTERS]: list.slice(0, 50) });
    await refreshLibrary();
    showToast("Draft saved to library");
  });

  writerOutputText.addEventListener("input", () => {
    updateWordCount(writerOutputText.value);
  });
}

function updateWordCount(text) {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  const limit = document.getElementById("wordBudget").valueAsNumber;
  writerWordCount.textContent = words + " / " + limit + " words" + (words > limit ? " · Shorten by " + (words - limit) : "");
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
      skills: document.getElementById("resumeSkills").value.split(",").map(s => s.trim()).filter(Boolean),
      fileSize: formatBytes(file.size),
      dateAdded: new Date().toISOString(),
      data: data,
    });

    try {
      await chrome.storage.local.set({ [K.RESUMES]: resumes });
      renderResumes(resumes);
      resumeRole.value = "";
      document.getElementById("resumeSkills").value = "";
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
        <button class="resume-btn analyze-btn" title="Send this PDF to Gemini to extract matching skills" data-idx="${idx}">Extract skills with Gemini</button>
        <button class="resume-btn preview-btn" data-idx="${idx}">Preview</button>
        <button class="resume-btn remove-btn text-danger" data-idx="${idx}">Remove</button>
      </div>
    `;
    resumeList.appendChild(li);
  });

  resumeList.querySelectorAll(".analyze-btn").forEach(btn => {
    const resume = resumes[Number(btn.dataset.idx)];
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        const result = await chrome.runtime.sendMessage({ action: "parseResumeToProfile", resumeFile: {
          mimeType: "application/pdf", data: resume.data.split(",")[1] } });
        if (!result?.profile) throw new Error(result?.error || "Resume analysis failed");
        const skills = result.profile.skills || {};
        const terms = [...(skills.technologies || []), ...(skills.core_competencies || [])];
        if (!terms.length) throw new Error("No skills found in this PDF");
        const latest = (await chrome.storage.local.get(K.RESUMES))[K.RESUMES] || [];
        const item = latest.find(r => r.id === resume.id);
        if (!item) throw new Error("This resume was removed");
        item.skills = [...new Set([...(item.skills || []), ...terms])];
        await chrome.storage.local.set({ [K.RESUMES]: latest });
        renderResumes(latest);
        showToast("Skills saved for matching");
      } catch (err) { showToast(err.message); }
      finally { btn.disabled = false; }
    };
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
        try {
          const parts = String(r.data).split(",");
          const mime = parts[0].split(":")[1]?.split(";")[0] || "application/pdf";
          const bytes = atob(parts[1] || "");
          const arr = new Uint8Array(bytes.length);
          for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
          const blob = new Blob([arr], { type: mime });
          const blobUrl = URL.createObjectURL(blob);
          window.open(blobUrl, "_blank", "noopener");
          setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        } catch (_) {
          showToast("Could not preview this resume PDF");
        }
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
  clearTimeout(toastTimer);
  toast.innerHTML = "";
  const textSpan = document.createElement("span");
  textSpan.textContent = msg;
  toast.appendChild(textSpan);

  const isPersistent = Boolean(actionObj && actionObj.actionLabel && typeof actionObj.onAction === "function");
  if (isPersistent) {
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

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "toast-close-btn";
    closeBtn.title = "Dismiss";
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", () => {
      clearTimeout(toastTimer);
      toast.classList.add("hidden");
    });
    toast.appendChild(closeBtn);
  }

  toast.classList.remove("hidden");
  if (!isPersistent) {
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 2500);
  }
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
