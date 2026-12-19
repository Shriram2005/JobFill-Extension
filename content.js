// content.js — Injected on demand (via chrome.scripting.executeScript) when
// the user clicks "Fill application" or triggers the keyboard shortcut.
//
// Key Principles:
// - Never submits or applies automatically.
// - Local rules AND local saved memory run first (0 API cost, instant, 100% private).
// - Preserves existing values by default unless overwrite is enabled.
// - Full Undo snapshot to restore all fields at any time.
// - Verified field setting with DOM feedback.
// - Autosave for new/edited learned answers (with sensitive data exclusion).
// - Explicit confirmation for resume attachment.
// - Logs filled forms as "Draft" and promotes to "Applied" on Mark Applied or submission.

var _global = typeof window !== "undefined" ? window : global;
var _jobfillActiveBar = _global._jobfillActiveBar || null;
_global._jobfillSnapshot = _global._jobfillSnapshot || new Map();
_global._jobfillFieldIds = _global._jobfillFieldIds || new WeakMap();
_global._jobfillElements = _global._jobfillElements || new Map();
_global._jobfillFieldSequence = _global._jobfillFieldSequence || 0;

_global.jobfillRun = async function jobfillRun() {
  if (window._jobfillRunning) return;
  window._jobfillRunning = true;

  // Clear per-run review tracking
  window._jobfillManualFields = [];
  window._jobfillHighlightedElements = [];

  const isTopFrame = window === window.top;
  const initialFields = jobfillScanFields();

  // If executing in a child frame (ad, tracker, widget) with 0 fields, exit silently
  if (!isTopFrame && initialFields.length === 0) {
    window._jobfillRunning = false;
    return;
  }

  const badge = jobfillCreateBadge();
  badge.setStatus("Scanning form fields…");

  try {
    // 1. Check for CAPTCHA
    if (jobfillDetectCaptcha()) {
      badge.setStatus(
        "CAPTCHA detected — please solve it, then click Fill again.",
        "warn"
      );
      return;
    }

    // 2. Fetch User Profile, Saved Memory & Preferences
    const stored = await chrome.storage.local.get([
      JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE,
      JOBFILL_DEFAULTS.STORAGE_KEYS.USER_MEMORY,
      JOBFILL_DEFAULTS.STORAGE_KEYS.OVERWRITE_EXISTING,
      JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE_PHOTO,
      JOBFILL_DEFAULTS.STORAGE_KEYS.SHOW_REVIEW_POPOVERS,
    ]);

    const profile = stored[JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE];
    const memory = stored[JOBFILL_DEFAULTS.STORAGE_KEYS.USER_MEMORY] || {};
    const overwriteExisting = Boolean(stored[JOBFILL_DEFAULTS.STORAGE_KEYS.OVERWRITE_EXISTING]);
    const profilePhoto = stored[JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE_PHOTO];
    const showReviewPopoversInitial = stored[JOBFILL_DEFAULTS.STORAGE_KEYS.SHOW_REVIEW_POPOVERS] !== false;
    if (badge && typeof badge.setShowReviewPopovers === "function") {
      badge.setShowReviewPopovers(showReviewPopoversInitial);
    }

    if (!profile || typeof profile !== "object" || Object.keys(profile).length === 0) {
      badge.setStatus(
        "No profile found in storage. Open JobFill settings to configure your profile.",
        "error"
      );
      return;
    }

    // 3. Scan Visible Fillable Fields
    const fields = initialFields.length > 0 ? initialFields : jobfillScanFields();
    if (fields.length === 0) {
      const hasIframes = document.querySelectorAll("iframe").length > 0;
      if (hasIframes) {
        badge.setStatus("Embedded application frame detected — filling…", "done");
        setTimeout(() => {
          if (badge && (!window._jobfillHighlightedElements || window._jobfillHighlightedElements.length === 0)) {
            badge.setStatus("Autofill active in embedded frame ✓", "done");
          }
        }, 1500);
      } else {
        badge.setStatus(
          "No fillable form fields found on this page.",
          "warn"
        );
      }
      return;
    }

    // Listen for manual edits so the user can easily save custom answers
    jobfillAttachEditListeners(fields);

    const compiledRules = jobfillBuildRules(profile);
    const counts = { rule: 0, memory: 0, ai: 0, manual: 0, skipped: 0 };
    const leftoverShort = [];
    const leftoverEssay = [];
    const leftoverChoice = [];
    const leftoverResume = [];
    const leftoverPhoto = [];

    // Pass 1: Local Rule Matching
    for (const field of fields) {
      // 1. Handle file uploads (Photos & Resumes)
      if (
        field.matchType === "file" ||
        field.matchType === "file-resume" ||
        field.matchType === "file-photo"
      ) {
        if (
          field.matchType === "file-resume" ||
          /resume|cv|curriculum\s*vitae/i.test(field.label || field.name || "")
        ) {
          leftoverResume.push(field);
        } else if (
          field.matchType === "file-photo" ||
          /photo|picture|avatar|headshot|portrait/i.test(field.label || field.name || "")
        ) {
          leftoverPhoto.push(field);
        } else {
          jobfillMarkManual(field, "File upload — please attach manually.");
          counts.manual++;
        }
        continue;
      }

      // 2. Handle Radio Groups
      if (field.matchType === "radio-group") {
        const hasExisting = field.options.some((opt) => {
          const optEl = jobfillFindElement(opt.id);
          return optEl && jobfillHasValue(optEl, "radio");
        });
        if (!overwriteExisting && hasExisting) {
          counts.skipped++;
          continue;
        }

        const matchedOpt =
          typeof jobfillMatchRadioGroup === "function"
            ? jobfillMatchRadioGroup(field, profile, compiledRules)
            : null;

        if (matchedOpt) {
          const optEl = jobfillFindElement(matchedOpt.id);
          if (await jobfillChooseRadio(field, optEl)) {
            jobfillMarkFilled({ id: matchedOpt.id }, "rule");
            counts.rule++;
          } else {
            leftoverChoice.push(field);
          }
        } else {
          leftoverChoice.push(field);
        }
        continue;
      }

      const el = jobfillFindElement(field.id);
      if (!el) continue;

      // Check if field already contains a value
      if (!overwriteExisting && jobfillHasValue(el, field.matchType)) {
        counts.skipped++;
        continue;
      }

      // 3. Handle Dropdowns / Select / Combobox
      if (field.matchType === "select" || field.matchType === "combobox") {
        const freeChoice = el.multiple || (field.matchType === "combobox" && !field.options?.length);
        const matched = freeChoice
          ? jobfillMatchField({ ...field, matchType: "text" }, profile, compiledRules)
          : jobfillMatchSelectOption(field, profile, compiledRules);

        if (matched) {
          jobfillSnapshotField(el, field.matchType);
          const success = await jobfillFillField(field, matched);
          if (success) {
            jobfillMarkFilled(field, "rule");
            counts.rule++;
          } else {
            leftoverChoice.push(field);
          }
        } else {
          leftoverChoice.push(field);
        }
        continue;
      }

      // 4. Handle Checkboxes (Agreements, certifications & skills)
      if (field.matchType === "checkbox") {
        const isAgreement =
          /\b(?:agree|certify|consent|confirm|acknowledge|truthful|accept|terms|accurate|signature)\b/i.test(
            field.rawLabel || field.label || field.name || ""
          );

        if (isAgreement) {
          jobfillMarkManual(field, "Review this agreement and choose your answer.");
          counts.manual++;
          continue;
        }

        const allSkills = [
          ...(profile.skills?.technologies || []),
          ...(profile.skills?.core_competencies || []),
        ];
        const labelLower = (field.rawLabel || field.label || "").trim().toLowerCase();
        const hasSkill = allSkills.some(
          (s) => s.toLowerCase() === labelLower || labelLower.includes(s.toLowerCase())
        );

        if (hasSkill) {
          jobfillSnapshotField(el, "checkbox");
          const success = await jobfillFillField(field, "yes");
          if (success) {
            jobfillMarkFilled(field, "rule");
            counts.rule++;
          } else {
            leftoverChoice.push(field);
          }
          continue;
        }

        leftoverChoice.push(field);
        continue;
      }

      // 6. Try local rule match for text, email, tel, date, month, etc.
      const value = jobfillMatchField(field, profile, compiledRules);
      if (value !== null && String(value).trim() !== "") {
        jobfillSnapshotField(el, field.matchType);
        const success = await jobfillFillField(field, value);
        if (success) {
          jobfillMarkFilled(field, "rule");
          counts.rule++;
        } else {
          jobfillMarkManual(field, "Could not set value — verify manually.");
          counts.manual++;
        }
      } else {
        if (field.matchType === "textarea-long") leftoverEssay.push(field);
        else leftoverShort.push(field);
      }
    }

    // Pass 1.5: Local Saved Memory Matching (0 API cost, instant — runs BEFORE Gemini)
    const remainingShort = [];
    const remainingChoice = [];
    const remainingEssay = [];

    const tryMemoryFill = async (field, fallbackList) => {
      if (typeof jobfillMatchMemory !== "function" || !memory || Object.keys(memory).length === 0) {
        fallbackList.push(field);
        return;
      }

      if (field.matchType === "radio-group") {
        const occupied = field.options.some((opt) =>
          jobfillHasValue(jobfillFindElement(opt.id), "radio")
        );
        if (!overwriteExisting && occupied) {
          counts.skipped++;
          return;
        }
        const match = jobfillMatchMemory(field, memory);
        if (match && match.option) {
          const optEl = jobfillFindElement(match.option.id);
          if (await jobfillChooseRadio(field, optEl)) {
            jobfillMarkFilled({ id: match.option.id }, "memory");
            counts.memory++;
            return;
          }
        }
        fallbackList.push(field);
        return;
      }

      const el = jobfillFindElement(field.id);
      if (!el) return;
      if (!overwriteExisting && jobfillHasValue(el, field.matchType)) {
        counts.skipped++;
        return;
      }

      const match = jobfillMatchMemory(field, memory);
      if (!match || !match.answer) {
        fallbackList.push(field);
        return;
      }

      jobfillSnapshotField(el, field.matchType);
      const success = await jobfillFillField(field, match.answer);
      if (success) {
        jobfillMarkFilled(field, "memory");
        counts.memory++;
      } else {
        fallbackList.push(field);
      }
    };

    for (const field of leftoverShort) await tryMemoryFill(field, remainingShort);
    for (const field of leftoverChoice) await tryMemoryFill(field, remainingChoice);
    for (const field of leftoverEssay) await tryMemoryFill(field, remainingEssay);

    // Pass 2: Gemini Field Mapping (batched for remaining short + choice fields)
    const mappingTargets = [...remainingShort, ...remainingChoice];
    if (mappingTargets.length > 0) {
      badge.setStatus(`AI mapping ${mappingTargets.length} field(s)…`);
      try {
        const mapping = await jobfillRequestFieldMapping(mappingTargets, profile);
        for (const field of mappingTargets) {
          const occupied = field.matchType === "radio-group"
            ? field.options.some(option => jobfillHasValue(jobfillFindElement(option.id), "radio"))
            : jobfillHasValue(jobfillFindElement(field.id), field.matchType);
          if (!overwriteExisting && occupied) { counts.skipped++; continue; }
          const raw = mapping[field.id];
          if (
            raw === null ||
            raw === undefined ||
            String(raw).includes(JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN) ||
            String(raw).trim() === ""
          ) {
            jobfillMarkManual(field, "Needs your input — profile lacks this info.");
            counts.manual++;
            continue;
          }

          // Handle Radio Group AI selection
          if (field.matchType === "radio-group") {
            const rawStr = String(raw).trim().toLowerCase();
            const isYes = /^(yes|true|y|1)$/i.test(rawStr);
            const isNo = /^(no|false|n|0)$/i.test(rawStr);
            let chosen = null;

            for (const opt of field.options) {
              const optLabel = String(opt.label || "").trim().toLowerCase();
              const optVal = String(opt.value || "").trim().toLowerCase();
              if (
                isYes &&
                (/^(yes|true|y|1)$/i.test(optVal) ||
                  /^(yes|true|y|1)$/i.test(optLabel) ||
                  optLabel.startsWith("yes"))
              ) {
                chosen = opt;
                break;
              }
              if (
                isNo &&
                (/^(no|false|n|0)$/i.test(optVal) ||
                  /^(no|false|n|0)$/i.test(optLabel) ||
                  optLabel.startsWith("no"))
              ) {
                chosen = opt;
                break;
              }
              if (
                optLabel === rawStr ||
                optVal === rawStr
              ) {
                chosen = opt;
                break;
              }
            }

            if (chosen) {
              const optEl = jobfillFindElement(chosen.id);
              if (await jobfillChooseRadio(field, optEl)) {
                jobfillMarkFilled({ id: chosen.id }, "ai");
                counts.ai++;
              } else {
                jobfillMarkManual(field, "Could not find radio element — check manually.");
                counts.manual++;
              }
            } else {
              jobfillMarkManual(field, "Verification failed — verify manually.");
              counts.manual++;
            }
            continue;
          }

          const el = jobfillFindElement(field.id);
          if (!el) continue;

          jobfillSnapshotField(el, field.matchType);
          const success = await jobfillFillField(field, raw);
          if (success) {
            jobfillMarkFilled(field, "ai");
            counts.ai++;
          } else {
            jobfillMarkManual(field, "Verification failed — verify manually.");
            counts.manual++;
          }
        }
      } catch (err) {
        mappingTargets.forEach((f) =>
          jobfillMarkManual(f, "AI mapping failed — please fill manually.")
        );
        counts.manual += mappingTargets.length;
        console.error("JobFill mapping error:", err);
      }
    }

    const jobContext =
      remainingEssay.length > 0 || leftoverResume.length > 0
        ? jobfillExtractJobContext()
        : "";

    // Pass 3: Open-ended Written Answers (Gemini tailored responses drafted concurrently)
    if (remainingEssay.length > 0) {
      badge.setStatus(`AI drafting ${remainingEssay.length} answer(s) concurrently…`);
      await Promise.all(
        remainingEssay.map(async (field) => {
          try {
            const answer = await jobfillRequestWrittenAnswer(field, profile, jobContext);
            const el = jobfillFindElement(field.id);
            if (!overwriteExisting && jobfillHasValue(el, field.matchType)) { counts.skipped++; return; }
            if (!answer || answer.includes(JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN)) {
              jobfillMarkManual(field, "Needs your input — profile lacks this info.");
              counts.manual++;
            } else if (el) {
              jobfillSnapshotField(el, field.matchType);
              const success = await jobfillFillField(field, answer);
              if (success) {
                jobfillMarkFilled(field, "ai");
                counts.ai++;
              } else {
                jobfillMarkManual(field, "Could not set answer — check manually.");
                counts.manual++;
              }
            }
          } catch (err) {
            jobfillMarkManual(field, "AI drafting error — fill manually.");
            counts.manual++;
            console.error("JobFill writing error:", err);
          }
        })
      );
    }

    // Pass 4: File Attachments (Profile Photos & Resumes)
    if (leftoverPhoto.length > 0) {
      for (const field of leftoverPhoto) {
        if (profilePhoto && profilePhoto.data) {
          badge.promptPhotoAttach(field, profilePhoto);
        } else {
          jobfillMarkManual(
            field,
            "Profile photo detected — upload your photo in JobFill settings to auto-attach."
          );
          counts.manual++;
        }
      }
    }

    if (leftoverResume.length > 0) {
      for (const field of leftoverResume) {
        badge.setStatus(`Selecting best resume for: "${jobfillTruncate(field.label, 40)}"…`);
        try {
          const resumeSelection = await jobfillRequestResume(jobContext);
          if (resumeSelection && resumeSelection.data) {
            badge.promptResumeAttach(field, resumeSelection);
          } else {
            jobfillMarkManual(field, "No resumes configured in Settings.");
            counts.manual++;
          }
        } catch (err) {
          jobfillMarkManual(field, "Resume selection error.");
          counts.manual++;
          console.error("JobFill resume selection error:", err);
        }
      }
    }

    // Update floating badge with summary
    badge.showSummary(counts, fields);



    // Append to local log
    await jobfillAppendLog({
      url: location.href,
      title: document.title,
      date: new Date().toISOString(),
      filledByRule: counts.rule,
      filledByMemory: counts.memory,
      filledByAI: counts.ai,
      needsManual: counts.manual,
      skipped: counts.skipped,
    });
  } catch (err) {
    console.error("JobFill fatal error:", err);
    badge.setStatus(`Something went wrong: ${err.message}`, "error");
  } finally {
    window._jobfillRunning = false;
  }
};

// Immediate execution when injected into a browser page
if (typeof window !== "undefined" && typeof window.jobfillRun === "function") {
  if (!window._jobfillNoAutoRun) {
    window.jobfillRun();
  }
}

// Runtime message listener for on-demand execution (e.g. from popup or shortcut)
if (typeof chrome !== "undefined" && chrome.runtime?.onMessage && !_global._jobfillRunListenerBound) {
  _global._jobfillRunListenerBound = true;
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message && message.action === "jobfillRun") {
      if (typeof window !== "undefined" && typeof window.jobfillRun === "function") {
        window.jobfillRun();
        sendResponse({ ok: true });
      }
      return true;
    }
  });
}

// ---------- Form Field Scanning & DOM Analysis (with Shadow DOM Support) ----------

function jobfillFindElement(id) {
  if (!id) return null;
  const el = _global._jobfillElements.get(id)?.deref();
  return el?.isConnected ? el : null;
}

function jobfillQuerySelectorAllDeep(selector, root) {
  const results = [];
  function visit(tree) {
    for (const el of tree.querySelectorAll(selector)) results.push(el);
    for (const host of tree.querySelectorAll("*")) {
      if (host.shadowRoot && !host.hasAttribute("data-jobfill-toolbar")) visit(host.shadowRoot);
    }
  }
  visit(root);
  return results;
}

function jobfillScanFields() {
  const atsSelector = [
    "input",
    "select",
    "textarea",
    "[contenteditable='true'], [contenteditable=''], [contenteditable='plaintext-only']",
    "[role='textbox']",
    "[role='combobox']",
    "[role='searchbox']",
    "[role='checkbox'], [role='switch']",
    "[role='radio']",
    "button[aria-haspopup='listbox']",
    "button[data-automation-id*='dropdown']",
    "button[data-automation-id*='select']",
    "div[data-automation-id*='select']",
    "div[data-uxi-element-id*='select']",
  ].join(", ");

  const nodes = jobfillQuerySelectorAllDeep(atsSelector, document.body || document.documentElement);
  for (const [id, ref] of _global._jobfillElements) {
    if (!ref.deref()?.isConnected) _global._jobfillElements.delete(id);
  }
  const fields = [];
  const radioGroups = new Map();


  for (const el of nodes) {
    if (el.disabled || el.readOnly || el.closest("[role=search]")) continue;
    if (el.type === "search" && !el.hasAttribute("aria-controls")) continue;
    if (el.tagName === "BUTTON") {
      const isCombobox =
        el.getAttribute("role") === "combobox" ||
        el.getAttribute("aria-haspopup") === "listbox" ||
        ["checkbox", "switch"].includes(el.getAttribute("role")) ||
        el.getAttribute("role") === "radio" ||
        /dropdown|select/i.test(el.getAttribute("data-automation-id") || "");
      if (!isCombobox) continue;
    } else if (el.type && ["hidden", "submit", "button", "reset", "image", "password", "color", "range"].includes(el.type)) {
      continue;
    }
    if (el.closest("[inert], [hidden], [aria-disabled='true'], [aria-readonly='true']")) continue;
    if (/(?:^|\s)(?:one-time-code|current-password|new-password|cc-\S+)(?:\s|$)/i.test(el.autocomplete || "")) continue;
    if (!jobfillIsVisible(el)) continue;

    if (!_global._jobfillFieldIds.has(el)) {
      _global._jobfillFieldIds.set(el, `jobfill-${++_global._jobfillFieldSequence}`);
    }
    const id = _global._jobfillFieldIds.get(el);
    if (!_global._jobfillElements.has(id)) _global._jobfillElements.set(id, new WeakRef(el));
    if (el.getAttribute("data-jobfill-id") !== id) el.setAttribute("data-jobfill-id", id);

    const label = jobfillFindLabel(el);
    let matchType;
    if (el.tagName === "SELECT") {
      matchType = "select";
    } else if (el.type === "radio" || el.getAttribute("role") === "radio") {
      matchType = "radio";
    } else if (el.type === "checkbox" || ["checkbox", "switch"].includes(el.getAttribute("role"))) {
      matchType = "checkbox";
    } else if (el.type === "file") {
      const isResume = /resume|cv|curriculum\s*vitae/i.test(label || el.name || el.id || "");
      const isPhoto =
        /photo|picture|avatar|headshot|portrait|candidate\s*image|profile\s*image/i.test(
          label || el.name || el.id || ""
        ) || (el.accept && /image/i.test(el.accept) && !isResume);
      matchType = isResume ? "file-resume" : isPhoto ? "file-photo" : "file";
    } else if (el.type === "date") {
      matchType = "date";
    } else if (el.type === "month") {
      matchType = "month";
    } else if (
      el.getAttribute("role") === "combobox" ||
      el.getAttribute("aria-haspopup") === "listbox" ||
      (el.getAttribute("role") === "searchbox" && el.hasAttribute("aria-controls")) ||
      /dropdown|select/i.test(el.getAttribute("data-automation-id") || "")
    ) {
      matchType = "combobox";
    } else if (el.tagName === "TEXTAREA") {
      const maxLen = el.maxLength && el.maxLength > 0 ? el.maxLength : Infinity;
      matchType = maxLen <= 120 || el.rows <= 2 ? "textarea-short" : "textarea-long";
    } else if (el.isContentEditable && !("value" in el)) {
      matchType = "textarea-long";
    } else {
      matchType = el.type || "text";
    }

    // Detect group question for radios and checkboxes
    let groupQuestion = "";
    if (matchType === "radio" || matchType === "checkbox") {
      const fieldset = el.closest("fieldset");
      if (fieldset) {
        const legend = fieldset.querySelector("legend");
        if (legend && legend.textContent.trim()) {
          groupQuestion = legend.textContent.trim();
        }
      }
      if (!groupQuestion) {
        const groupContainer = el.closest("[role='radiogroup'], [role='group']");
        if (groupContainer) {
          const groupLabel =
            groupContainer.getAttribute("aria-label") ||
            (groupContainer.getAttribute("aria-labelledby") &&
              groupContainer.getAttribute("aria-labelledby").split(/\s+/).map(id => el.getRootNode().getElementById(id)?.textContent).filter(Boolean).join(" "));
          if (groupLabel) groupQuestion = groupLabel.trim();
        }
      }
      if (!groupQuestion && el.name) {
        let prev = el.closest("div")?.previousElementSibling;
        if (prev && /h[1-6]|p|label/i.test(prev.tagName) && prev.textContent.trim().length < 150) {
          groupQuestion = prev.textContent.trim();
        }
      }
    }

    // Handle Radio Buttons: Group by name or group container
    if (matchType === "radio") {
      if (!groupQuestion) {
        const question = el.closest("[role=listitem], [data-params]")?.querySelector("[role=heading], legend");
        groupQuestion = question?.textContent.trim() || "";
      }
      const groupScope = el.closest("[role=radiogroup], fieldset, [role=listitem]") || el.form || el.getRootNode();
      const groupKey = el.name
        ? `name:${el.name}`
        : groupScope.matches?.("[role=radiogroup]") ? "group"
        : groupQuestion
        ? `q:${groupQuestion}`
        : `id:${id}`;
      if (!radioGroups.has(groupScope)) radioGroups.set(groupScope, new Map());
      const scopedGroups = radioGroups.get(groupScope);
      if (!scopedGroups.has(groupKey)) {
        scopedGroups.set(groupKey, {
          id: "jobfill-group-" + id,
          tag: "radiogroup",
          matchType: "radio-group",
          groupQuestion: groupQuestion,
          label: groupQuestion || label || el.name || "Radio Selection",
          name: el.name || "",
          options: [],
        });
      }
      const grp = scopedGroups.get(groupKey);
      grp.options.push({
        id,
        label: el.getAttribute("aria-label") || el.getAttribute("data-value") || label || el.value || `Option ${grp.options.length + 1}`,
        value: el.getAttribute("data-value") || el.value || "",
      });
      continue;
    }

    const autocomplete = el.getAttribute("autocomplete") || "";
    const maxLength = el.maxLength && el.maxLength > 0 ? el.maxLength : null;

    const field = {
      id,
      tag: el.tagName.toLowerCase(),
      matchType,
      label,
      rawLabel: label,
      groupQuestion,
      autocomplete,
      maxLength,
      placeholder: el.getAttribute("placeholder") || "",
      name: el.getAttribute("name") || "",
      elementId: el.id || "",
    };

    if (matchType === "select") {
      field.options = Array.from(el.options).filter(opt => !opt.disabled && !opt.closest("optgroup[disabled]"))
        .map((o) => o.textContent.trim())
        .filter(Boolean);
    }
    if (matchType === "combobox") {
      const listId = el.getAttribute("aria-controls") || el.getAttribute("aria-owns");
      if (listId) {
        const listEl = el.getRootNode().getElementById(listId) || document.getElementById(listId);
        if (listEl) {
          field.options = Array.from(listEl.querySelectorAll("[role='option'], li, [data-automation-id*=menuItem]"))
            .map((o) => o.textContent.trim())
            .filter(Boolean);
        }
      }
    }
    if (matchType === "checkbox") {
      field.groupValue = el.value;
    }

    fields.push(field);
  }

  // Append composite radio groups into scanned fields
  for (const scopedGroups of radioGroups.values()) {
    fields.push(...scopedGroups.values());
  }

  return fields;
}

function jobfillIsVisible(el) {
  if (!el) return false;
  if (el.disabled || el.readOnly) return false;
  if (el.closest("fieldset[disabled]")) return false;

  // Workday, Greenhouse & modern CSS frameworks frequently visually hide native
  // checkboxes, radios, or file inputs behind styled labels, spans, or dropzones.
  const isCheckOrRadio =
    el.type === "checkbox" ||
    el.type === "radio" ||
    ["checkbox", "switch"].includes(el.getAttribute("role")) ||
    el.getAttribute("role") === "radio";
  const isFileInput = el.type === "file";

  if (isCheckOrRadio || isFileInput) {
    const parentWrapper = el.closest("label, [data-automation-id*='formLabel'], .form-group, div");
    if (parentWrapper) {
      const pStyle = window.getComputedStyle(parentWrapper);
      if (pStyle.display === "none" || pStyle.visibility === "hidden") {
        return false;
      }
      const pRect = parentWrapper.getBoundingClientRect();
      if (pRect.width > 0 && pRect.height > 0) {
        return true;
      }
    }
  }

  if (el.closest("[aria-hidden='true']:not([role='combobox']):not(button)")) return false;

  const style = window.getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden") {
    return false;
  }
  if (!isCheckOrRadio && !isFileInput && style.opacity === "0") {
    return false;
  }

  // Geometry check
  const rect = el.getBoundingClientRect();
  if (!isCheckOrRadio && !isFileInput && rect.width === 0 && rect.height === 0 && style.position !== "fixed") {
    return false;
  }

  return true;
}

function jobfillFindLabel(el) {
  // 1. Workday data-automation-id
  const autoId = el.getAttribute("data-automation-id") || "";

  // 2. aria-labelledby
  const labelledBy = el.getAttribute("aria-labelledby");
  if (labelledBy) {
    const ids = labelledBy.split(/\s+/);
    const text = ids
      .map((id) => el.getRootNode().getElementById(id)?.textContent?.trim())
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  // 3. aria-label
  const ariaLabel = el.getAttribute("aria-label");
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

  if (el.labels?.length) {
    const names = Array.from(el.labels, label => {
      const copy = label.cloneNode(true);
      copy.querySelectorAll("input, select, textarea, button").forEach(node => node.remove());
      return copy.textContent.trim();
    }).filter(Boolean);
    if (names.length) return names.join(" ");
  }

  // 4. label[for="id"]
  if (el.id) {
    try {
      const forLabel = el.getRootNode().querySelector(`label[for="${CSS.escape(el.id)}"]`);
      if (forLabel && forLabel.textContent.trim()) return forLabel.textContent.trim();
    } catch (_) {}
  }

  // 5. Workday form label container
  const wdLabel = el.closest("[data-automation-id*='formLabel'], [data-automation-id*='formField']")?.querySelector("label, [data-automation-id*='label']");
  if (wdLabel && wdLabel.textContent.trim()) {
    const clone = wdLabel.cloneNode(true);
    clone.querySelectorAll("input, select, textarea, button").forEach((c) => c.remove());
    if (clone.textContent.trim()) return clone.textContent.trim();
  }

  // 6. Closest wrapping label or field container (Greenhouse, Lever, Ashby)
  const closestLabel = el.closest("label, .field, .application-question, .form-group, [data-automation-id*='formGroup']");
  if (closestLabel) {
    const labelEl = closestLabel.querySelector("label, .field-label, .application-label, legend");
    if (labelEl && labelEl !== el && labelEl.textContent.trim()) {
      const clone = labelEl.cloneNode(true);
      clone.querySelectorAll("input, select, textarea, button").forEach((c) => c.remove());
      if (clone.textContent.trim()) return clone.textContent.trim();
    }
  }

  // 7. Surrounding container / heading text
  let node = el.previousElementSibling;
  let hops = 0;
  while (node && hops < 3) {
    const text = node.textContent && node.textContent.trim();
    if (node.matches("input, select, textarea, button, label[for]") || node.querySelector("input, select, textarea")) break;
    if (text && text.length > 1 && text.length < 150) return text;
    node = node.previousElementSibling;
    hops++;
  }

  // 8. If nothing found, parse data-automation-id (e.g. legalNameSection_firstName -> "legal name first name")
  if (autoId) {
    const cleanAutoId = autoId
      .replace(/section/i, " ")
      .replace(/formfield/i, " ")
      .replace(/([A-Z])/g, " $1")
      .replace(/[_-]/g, " ")
      .trim();
    if (cleanAutoId.length > 2) return cleanAutoId;
  }

  return el.getAttribute("placeholder") || el.name || el.id || (el.type === "email" ? "Email" : el.type === "tel" ? "Phone" : "");
}

function jobfillHasValue(el, matchType) {
  if (!el) return false;
  if (matchType === "select") {
    return Array.from(el.selectedOptions).some(option => option.value.trim() && !option.disabled && !/^(?:please )?(?:select|choose)(?:\s|$)/i.test(option.textContent.trim()));
  }
  if (matchType === "combobox" && !(el instanceof HTMLInputElement)) {
    const display = el.textContent.trim();
    return !!display && !/^(?:please )?(?:select|choose|pick|search)\b/i.test(display) && !el.hasAttribute("data-placeholder");
  }
  if (matchType === "radio" || matchType === "checkbox") {
    return el.checked === true || el.getAttribute("aria-checked") === "true";
  }
  if (el.isContentEditable && !("value" in el)) {
    return (el.textContent || "").trim().length > 0;
  }
  return String(el.value || "").trim().length > 0;
}

// Snapshot original values prior to modifying for full Undo support
function jobfillSnapshotField(el, matchType) {
  if (!el) return;
  const id = el.getAttribute("data-jobfill-id");
  if (!id || window._jobfillSnapshot.has(id)) return;

  if (matchType === "select") {
    window._jobfillSnapshot.set(id, {
      type: "select",
      value: el.value,
      selectedIndex: el.selectedIndex,
      selected: el.multiple ? Array.from(el.options, option => option.selected) : null,
    });
  } else if (matchType === "radio" || matchType === "checkbox") {
    window._jobfillSnapshot.set(id, {
      type: "check",
      checked: jobfillHasValue(el, matchType),
    });
  } else if (el.isContentEditable && !("value" in el)) {
    window._jobfillSnapshot.set(id, {
      type: "contenteditable",
      text: el.textContent,
    });
  } else {
    window._jobfillSnapshot.set(id, {
      type: "value",
      value: el.value,
    });
  }
}

// ---------- Field Filling & Value Verification (with React & ATS Support) ----------

async function jobfillChooseRadio(field, el) {
  if (!el) return false;
  for (const option of field.options) {
    jobfillSnapshotField(jobfillFindElement(option.id), "radio");
  }
  if (jobfillHasValue(el, "radio")) return true;
  el.click();
  if (jobfillHasValue(el, "radio")) return true;
  // Some controlled ARIA groups publish their selected state after rendering.
  for (let attempt = 0; attempt < 4 && el.isConnected; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 40));
    if (jobfillHasValue(el, "radio")) return true;
  }
  return false;
}

async function jobfillFillCustomDropdown(el, value) {
  const tree = el.getRootNode();
  const normalize = text => String(text || "").trim().toLowerCase();
  const target = normalize(value);
  if (!target) return false;
  const popupSelector = "[role=listbox], .select__menu, [data-radix-popper-content-wrapper]";
  const visible = node => node.getClientRects().length && !node.closest("[aria-hidden=true]");
  const menus = () => [...new Set([...tree.querySelectorAll(popupSelector), ...(tree === document ? [] : document.querySelectorAll(popupSelector))])].filter(visible);
  const previous = new Set(menus());
  const editable = el instanceof HTMLInputElement;
  const initial = el.value;
  el.focus();
  if (el.getAttribute("aria-expanded") !== "true") el.click();
  if (editable) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  }
  const deadline = performance.now() + 700;
  do {
    const ids = (el.getAttribute("aria-controls") || el.getAttribute("aria-owns") || "").split(/\s+/);
    let menu = ids.map(id => tree.getElementById(id) || document.getElementById(id)).find(node => node && visible(node));
    if (!menu && !ids.some(Boolean)) {
      const opened = menus().filter(node => !previous.has(node));
      if (opened.length === 1) menu = opened[0];
    }
    const options = Array.from(menu?.querySelectorAll("[role=option], li, [data-automation-id*=menuItem]") || []);
    const matches = options.filter(node => visible(node) && !node.matches(":disabled,[aria-disabled=true]") &&
      normalize(node.textContent) === target);
    if (matches.length === 1) {
      const option = matches[0];
      option.click();
      await new Promise(resolve => setTimeout(resolve, 0));
      return option.getAttribute("aria-selected") === "true" ||
        (!editable && normalize(el.textContent) === target) ||
        ((!option.isConnected || !visible(option) || el.getAttribute("aria-expanded") === "false") &&
          (!editable || !el.value || normalize(el.value) === target));
    }
    await new Promise(resolve => setTimeout(resolve, 35));
  } while (el.isConnected && performance.now() < deadline);
  if (editable && el.value === String(value)) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, initial);
    el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  }
  return false;
}

function jobfillFillField(field, value) {
  const el = jobfillFindElement(field.id);
  if (!el) return false;

  if (field.matchType === "select") {
    if (el.multiple) {
      const options = Array.from(el.options);
      const exact = options.some(opt => opt.text.trim().toLowerCase() === String(value).trim().toLowerCase());
      const values = Array.isArray(value) ? value : exact ? [value] : String(value).split(/[,;]/);
      const chosen = values.map(term => options.find(opt => !opt.disabled && !opt.closest("optgroup[disabled]") &&
        [opt.text, opt.value].some(label => label.trim().toLowerCase() === String(term).trim().toLowerCase())));
      if (!chosen.length || chosen.some(opt => !opt)) return false;
      options.forEach(opt => { opt.selected = chosen.includes(opt); });
      el.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      return chosen.every(opt => opt.selected);
    }
    const valTrimmed = String(value).trim().toLowerCase();
    const match = Array.from(el.options).find(option =>
      !option.disabled && !option.closest("optgroup[disabled]") &&
      (option.textContent.trim().toLowerCase() === valTrimmed || option.value.trim().toLowerCase() === valTrimmed)
    );
    if (match) {
      el.selectedIndex = match.index;
      el.value = match.value;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        HTMLSelectElement.prototype,
        "value"
      )?.set;
      if (nativeSetter) nativeSetter.call(el, match.value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.dispatchEvent(new Event("blur", { bubbles: true }));
      return el.selectedIndex === match.index || el.value === match.value;
    }
    return false;
  }

  if (field.matchType === "combobox") {
    return jobfillFillCustomDropdown(el, value);
  }

  if (field.matchType === "date" || field.matchType === "month") {
    const formatted =
      typeof jobfillFormatDate === "function"
        ? jobfillFormatDate(value, field.matchType)
        : String(value);
    const proto = HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (nativeSetter) nativeSetter.call(el, formatted);
    else el.value = formatted;

    const tracker = el._valueTracker;
    if (tracker) tracker.setValue("");

    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return Boolean(formatted) && el.value === formatted && el.validity.valid;
  }

  if (field.matchType === "radio" || field.matchType === "checkbox") {
    const valStr = String(value).trim().toLowerCase();
    const fieldVal = String(field.groupValue || el.value || "").trim().toLowerCase();
    const fieldLabel = String(field.rawLabel || field.label || "").trim().toLowerCase();

    const isYes = /^(yes|true|y|1|agree)$/i.test(valStr);
    const isNo = /^(no|false|n|0|disagree)$/i.test(valStr);

    let shouldCheck = false;
    if (isYes) {
      if (
        fieldVal === "yes" ||
        fieldVal === "true" ||
        fieldVal === "1" ||
        /^(yes|agree)$/i.test(fieldLabel) ||
        fieldLabel.startsWith("yes")
      ) {
        shouldCheck = true;
      }
    } else if (isNo) {
      if (
        fieldVal === "no" ||
        fieldVal === "false" ||
        fieldVal === "0" ||
        /^(no|disagree)$/i.test(fieldLabel) ||
        fieldLabel.startsWith("no")
      ) {
        shouldCheck = true;
      }
    } else {
      if (
        valStr === fieldVal ||
        valStr === fieldLabel ||
        fieldLabel.includes(valStr) ||
        valStr.includes(fieldLabel)
      ) {
        shouldCheck = true;
      }
    }

    if (field.matchType === "checkbox" && isYes) {
      shouldCheck = true;
    }

    if (shouldCheck) {
      if (!jobfillHasValue(el, field.matchType)) el.click();
      return jobfillHasValue(el, field.matchType);
    }
    return false;
  }

  const text = String(value);
  const editable = el.isContentEditable && !("value" in el);
  if (!editable && !(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return false;
  if (el.maxLength >= 0 && text.length > el.maxLength) return false;
  const inputEvent = { bubbles: true, composed: true, data: text, inputType: "insertText" };
  if (!el.dispatchEvent(new InputEvent("beforeinput", { ...inputEvent, cancelable: true }))) return false;
  if (editable) {
    el.textContent = text;
  } else {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, text);
  }
  el.dispatchEvent(new InputEvent("input", inputEvent));
  el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  if (editable) return el.textContent === text;
  // Verify that the element accepted the new value
  return el.value === String(value) && el.validity?.valid !== false;
}

function jobfillFillFile(field, fileData) {
  const el = jobfillFindElement(field.id);
  if (!el || !fileData || !fileData.data) return false;

  try {
    const dataUriParts = fileData.data.split(",");
    const byteString = atob(dataUriParts[1]);
    const mimeString =
      dataUriParts[0].split(":")[1]?.split(";")[0] ||
      fileData.mimeType ||
      "application/octet-stream";
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
      ia[i] = byteString.charCodeAt(i);
    }
    const blob = new Blob([ab], { type: mimeString });
    const defaultName = mimeString.includes("image") ? "profile_photo.jpg" : "Resume.pdf";
    const file = new File([blob], fileData.filename || defaultName, { type: mimeString });

    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(file);
    el.files = dataTransfer.files;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));

    return el.files && el.files.length > 0;
  } catch (err) {
    console.error("JobFill file upload error:", err);
    return false;
  }
}

function jobfillFindVisibleUploadTrigger(fileInputEl) {
  if (!fileInputEl) return null;
  // 1. Check for label[for="id"]
  if (fileInputEl.id) {
    try {
      const lbl = fileInputEl.getRootNode().querySelector(`label[for="${CSS.escape(fileInputEl.id)}"]`);
      if (lbl && lbl.getBoundingClientRect().height > 0) return lbl;
    } catch (_) {}
  }
  // 2. Check closest label
  const parentLabel = fileInputEl.closest("label");
  if (parentLabel && parentLabel.getBoundingClientRect().height > 0) {
    return parentLabel;
  }
  // 3. Check closest dropzone or upload container
  const container = fileInputEl.closest(
    "[data-automation-id*='upload'], [data-automation-id*='file'], [class*='upload'], [class*='dropzone'], [class*='file-picker'], [class*='attachment'], [role='button']"
  );
  if (container && container.getBoundingClientRect().height > 0) {
    return container;
  }
  // 4. Check sibling button or parent element
  if (fileInputEl.parentElement) {
    const btn = fileInputEl.parentElement.querySelector("button, a, [role='button']");
    if (btn && btn.getBoundingClientRect().height > 0) return btn;
    if (fileInputEl.parentElement.getBoundingClientRect().height > 0) return fileInputEl.parentElement;
  }
  return fileInputEl;
}

function jobfillMarkFilled(field, source) {
  const el = jobfillFindElement(field.id);
  if (!el) return;
  el.setAttribute("data-jobfill-filled", source);
  const color = source === "rule" ? "#10b981" : source === "memory" ? "#0d9488" : "#3b82f6";
  el.style.setProperty("outline", `1.5px solid ${color}`, "important");
  el.style.setProperty("outline-offset", "1px", "important");
  el.title =
    source === "rule"
      ? "Filled by JobFill (Profile Match)"
      : source === "memory"
      ? "Filled by JobFill (Saved Answer)"
      : "Filled by JobFill (AI)";
  window._jobfillHighlightedElements.push(el);

  if (!el.getAttribute("data-jobfill-popover-bound")) {
    el.setAttribute("data-jobfill-popover-bound", "true");
    el.addEventListener("focus", () => {
      if (_jobfillActiveBar && typeof _jobfillActiveBar.handleFieldFocus === "function") {
        _jobfillActiveBar.handleFieldFocus(el, field, source, null);
      }
    });
  }
}

function jobfillMarkManual(field, reason) {
  const el = jobfillFindElement(field.options?.[0]?.id || field.id);
  if (!el) return;
  el.setAttribute("data-jobfill-manual", "true");
  el.style.setProperty("outline", "1.5px solid #f59e0b", "important");
  el.style.setProperty("outline-offset", "1px", "important");
  el.title = `JobFill review: ${reason}`;
  window._jobfillManualFields.push({ el, field, reason });
  window._jobfillHighlightedElements.push(el);

  if (!el.getAttribute("data-jobfill-popover-bound")) {
    el.setAttribute("data-jobfill-popover-bound", "true");
    el.addEventListener("focus", () => {
      if (_jobfillActiveBar && typeof _jobfillActiveBar.handleFieldFocus === "function") {
        _jobfillActiveBar.handleFieldFocus(el, field, "manual", reason);
      }
    });
  }
}

// ---------- User Input Observation, Autosave & Sensitive Filter ----------

let _jobfillMemoryWriteQueue = Promise.resolve();

function jobfillQueueMemorySave(newEntries) {
  if (!newEntries || Object.keys(newEntries).length === 0) return Promise.resolve();
  _jobfillMemoryWriteQueue = _jobfillMemoryWriteQueue
    .then(() => jobfillSaveToMemory(newEntries))
    .catch((err) => {
      console.warn("JobFill: autosave failed:", err);
    });
  return _jobfillMemoryWriteQueue;
}

function jobfillExtractFieldValue(field, el) {
  if (!el) return "";
  if (field.matchType === "select") {
    if (!el.value) return "";
    const text = Array.from(el.selectedOptions, (opt) => opt.text.trim())
      .filter(Boolean)
      .join(", ");
    if (!text || /^(--|select\b|choose\b|please\s+select)/i.test(text)) return "";
    return text;
  }
  if (field.matchType === "radio" || field.matchType === "checkbox") {
    return el.checked ? "yes" : "";
  }
  if (el.hasAttribute("contenteditable")) {
    return el.textContent.trim();
  }
  return String(el.value ?? el.textContent ?? "").trim();
}

function jobfillAutosaveField(field, el, labelOverride = null) {
  if (!el || !el.isConnected) return;
  if (el.type === "password" || el.type === "hidden") return;

  const labelText = labelOverride || field.label || field.placeholder || field.name || "";
  if (!labelText || jobfillIsSensitiveField(labelText)) return;

  const val = jobfillExtractFieldValue(field, el);
  if (!val) return;
  if (el.getAttribute("data-jobfill-last-autosaved") === val) return;

  const question = jobfillNormalizeQuestion(labelText);
  if (!question) return;

  el.setAttribute("data-jobfill-last-autosaved", val);
  jobfillQueueMemorySave({
    [question]: {
      answer: val,
      fieldType: field.matchType,
      lastUsed: new Date().toISOString(),
      timesUsed: 1,
      source: "autosave",
    },
  });
}

function jobfillAttachEditListeners(fields) {
  for (const field of fields) {
    if (
      field.matchType === "file" ||
      field.matchType === "file-resume" ||
      field.matchType === "file-photo"
    ) {
      continue;
    }

    if (field.matchType === "radio-group" && Array.isArray(field.options)) {
      const groupLabel = field.groupQuestion || field.label || "";
      if (!groupLabel || jobfillIsSensitiveField(groupLabel)) continue;
      const question = jobfillNormalizeQuestion(groupLabel);
      if (!question) continue;

      for (const opt of field.options) {
        const optEl = jobfillFindElement(opt.id);
        if (!optEl || optEl.getAttribute("data-jobfill-observed")) continue;
        optEl.setAttribute("data-jobfill-observed", "true");
        optEl.addEventListener(
          "change",
          (e) => {
            if (!e.isTrusted || !optEl.checked) return;
            const answer = String(opt.label || opt.value || "").trim();
            if (!answer) return;
            jobfillQueueMemorySave({
              [question]: {
                answer,
                fieldType: "radio-group",
                lastUsed: new Date().toISOString(),
                timesUsed: 1,
                source: "autosave",
              },
            });
          },
          { passive: true }
        );
      }
      continue;
    }

    const el = jobfillFindElement(field.id);
    if (!el || el.getAttribute("data-jobfill-observed")) continue;
    if (el.type === "password" || el.type === "hidden") continue;
    el.setAttribute("data-jobfill-observed", "true");

    let debounceTimer = null;

    const onInput = (e) => {
      if (!e.isTrusted) return;
      el.setAttribute("data-jobfill-user-edited", "true");
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        jobfillAutosaveField(field, el);
      }, 900);
    };

    const onCommit = (e) => {
      if (!e.isTrusted) return;
      if (e.type === "change") {
        el.setAttribute("data-jobfill-user-edited", "true");
      }
      if (el.getAttribute("data-jobfill-user-edited") !== "true") return;
      clearTimeout(debounceTimer);
      jobfillAutosaveField(field, el);
    };

    el.addEventListener("input", onInput, { passive: true });
    el.addEventListener("change", onCommit, { passive: true });
    el.addEventListener("blur", onCommit, { passive: true });
  }
}

function jobfillIsSensitiveField(labelOrName) {
  if (typeof jobfillIsSensitiveFieldLabel === "function") {
    return jobfillIsSensitiveFieldLabel(labelOrName);
  }
  const text = String(labelOrName || "").toLowerCase();
  const sensitivePatterns = [
    /pass(word|code)?/i,
    /ssn|social\s*security/i,
    /pin\b/i,
    /cvv|cvc|security\s*code/i,
    /credit\s*card|debit\s*card|card\s*number/i,
    /bank\s*account|routing\s*number|iban/i,
    /driver'?s?\s*license|passport/i,
    /secret/i,
  ];
  return sensitivePatterns.some((pattern) => pattern.test(text));
}

// ---------- Floating Badge Toolbar (Shadow DOM) ----------

function jobfillCreateBadge() {
  _jobfillActiveBar?.remove();
  const host = document.createElement("div");
  host.setAttribute("data-jobfill-toolbar", "true");
  host.style.cssText = "all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647";
  document.documentElement.append(host);
  const shadow = host.attachShadow({ mode: "open" });
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = chrome.runtime.getURL("content.css");
  shadow.append(link);
  const root = document.createElement("div");
  root.innerHTML = `
    <div class="float" id="float">
      <section class="dock" id="dock" aria-label="JobFill application assistant">
        <header id="handle" title="Drag to move">
          <span class="mark" aria-hidden="true"></span><strong>JobFill</strong>
          <button class="icon" id="min" aria-label="Minimize assistant" title="Minimize">−</button>
          <button class="icon" id="close" aria-label="Dismiss assistant" title="Dismiss">×</button>
        </header>
        <div class="body">
          <div class="headline"><span class="signal" aria-hidden="true"></span><h2 id="status" role="status">Scanning form…</h2></div>
          <div class="metrics" id="metrics" hidden>
            <div><b id="local">0</b>Profile</div>
            <div id="savedWrap" hidden><b id="saved">0</b>Saved</div>
            <div><b id="ai">0</b>AI</div>
            <div><b id="manual">0</b>To review</div>
          </div>
          <p id="kept" class="kept" hidden></p>
          <div class="tracker-bar" id="trackerBar" hidden>
            <span id="trackerText">Saved as Draft</span>
            <button id="markAppliedBtn" class="tracker-btn" hidden>Mark Applied</button>
          </div>
          <div class="task" id="attachment" hidden>
            <strong id="attachTitle"></strong><p id="filename"></p>
            <div class="row"><button id="attach" class="primary">Attach file</button><button id="skip">Skip</button></div>
          </div>
          <div class="task" id="step" hidden>
            <strong id="stepTitle"></strong>
            <div class="row"><button id="fillStep" class="primary">Fill next step</button><button id="later">Dismiss</button></div>
          </div>
          <div id="inlineReview"></div>
          <button id="start" class="primary full" hidden>Review fields <span aria-hidden="true">→</span></button>
          <details id="tools" hidden><summary>Fill tools</summary>
            <div class="tool-list">
              <button id="undo">Undo fill</button>
              <label><input type="checkbox" id="hints" checked> Show tips beside fields</label>
            </div>
          </details>
        </div>
      </section>
      <button id="pill" class="pill" hidden title="Expand assistant"><span class="mark" aria-hidden="true"></span><strong>JobFill</strong><span id="brief"></span><span aria-hidden="true">↗</span></button>
    </div>
    <section class="review" id="review" aria-label="Field review" hidden>
      <div class="review-head"><strong id="counter"></strong><button class="icon" id="stop" aria-label="Close review">×</button></div>
      <h3 id="question"></h3><p id="reason"></p>
      <div class="row"><button id="prev" aria-label="Previous field">←</button><button id="next" aria-label="Next field">→</button><button id="done" class="primary">Mark reviewed</button></div>
    </section>
    <div class="notice" id="notice" role="status" hidden></div>`;
  shadow.append(root);
  /**
   * @type {{
   *   float: HTMLElement, dock: HTMLElement, handle: HTMLElement,
   *   min: HTMLButtonElement, close: HTMLButtonElement, status: HTMLElement,
   *   metrics: HTMLElement, local: HTMLElement, savedWrap: HTMLElement,
   *   saved: HTMLElement, ai: HTMLElement, manual: HTMLElement,
   *   kept: HTMLElement, trackerBar: HTMLElement, trackerText: HTMLElement,
   *   markAppliedBtn: HTMLButtonElement, attachment: HTMLElement,
   *   attachTitle: HTMLElement, filename: HTMLElement,
   *   attach: HTMLButtonElement, skip: HTMLButtonElement,
   *   step: HTMLElement, stepTitle: HTMLElement,
   *   fillStep: HTMLButtonElement, later: HTMLButtonElement,
   *   inlineReview: HTMLElement, start: HTMLButtonElement,
   *   tools: HTMLDetailsElement, undo: HTMLButtonElement,
   *   hints: HTMLInputElement, pill: HTMLButtonElement, brief: HTMLElement,
   *   review: HTMLElement, counter: HTMLElement, stop: HTMLButtonElement,
   *   question: HTMLElement, reason: HTMLElement,
   *   prev: HTMLButtonElement, next: HTMLButtonElement,
   *   done: HTMLButtonElement, notice: HTMLElement
   * }}
   */
  const ui = /** @type {any} */ (Object.fromEntries(Array.from(root.querySelectorAll("[id]"), el => [el.id, el])));
  const events = new AbortController();
  const attachments = [];
  let fields = [];
  let totals = null;
  let current = null;
  let nextStep = null;
  let attachedResume = "";
  let loggedAppId = null;
  let trackedStatus = null;
  let pendingSubmitAt = 0;
  let loggingInFlight = false;
  let submitWatcherBound = false;
  let noticeTimer;
  let position;
  let drag;

  function notify(message) {
    clearTimeout(noticeTimer);
    ui.notice.textContent = message;
    ui.notice.hidden = false;
    noticeTimer = setTimeout(() => { ui.notice.hidden = true; }, 3200);
  }

  function setStatus(text, type = "info") {
    ui.status.textContent = text;
    ui.dock.dataset.state = type;
    ui.brief.textContent = text;
    ui.brief.title = text;
  }

  function reviewList() {
    return (window._jobfillManualFields || []).filter(item => item.el.isConnected && item.el.hasAttribute("data-jobfill-manual"));
  }

  function refresh() {
    const remaining = reviewList().length;
    ui.start.hidden = !remaining || !!current || attachments.length > 0 || !!nextStep;
    if (totals) {
      const filled = totals.rule + totals.memory + totals.ai;
      const title = remaining ? "Ready for review" : filled ? "Fill complete" : "No new fields filled";
      setStatus(title, remaining ? "review" : "done");
      ui.local.textContent = String(totals.rule);
      ui.savedWrap.hidden = totals.memory === 0;
      ui.saved.textContent = String(totals.memory);
      ui.metrics.dataset.cols = totals.memory > 0 ? "4" : "3";
      ui.ai.textContent = String(totals.ai);
      ui.manual.textContent = String(remaining);
      ui.brief.textContent = remaining ? remaining + " to review" : filled + " filled";
      ui.start.firstChild.textContent = "Review " + remaining + (remaining === 1 ? " field " : " fields ");
    }
    const file = attachments[0];
    ui.attachment.hidden = !file;
    if (file) {
      ui.attachTitle.textContent = file.photo ? "Attach profile photo?" : "Attach resume?";
      ui.filename.textContent = [file.data.filename || file.data.role || "Selected file", file.data.explanation].filter(Boolean).join(" · ");
      ui.brief.textContent = "File to attach";
    }
    ui.step.hidden = !nextStep || !!file || !!current;
    if (!ui.step.hidden) ui.brief.textContent = "Next step ready";
    ui.brief.title = ui.brief.textContent;
  }

  function positionDock() {
    if (!position) return;
    const rect = ui.float.getBoundingClientRect();
    const left = Math.max(8, Math.min(position.left, window.innerWidth - rect.width - 8));
    const top = Math.max(8, Math.min(position.top, window.innerHeight - rect.height - 8));
    Object.assign(ui.float.style, { left: left + "px", top: top + "px", bottom: "auto", right: "auto" });
  }

  // Put the review beside its field when it fits. Otherwise the dock hosts it.
  function positionReview() {
    if (!current) return;
    if (!current.el.isConnected) { endReview(); return; }
    const bounds = current.el.getBoundingClientRect();
    const card = ui.review;
    const dock = ui.float.getBoundingClientRect();
    const width = Math.min(288, window.innerWidth - 24);
    const left = Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12));
    const height = card.offsetHeight;
    const candidates = [bounds.bottom + 8, bounds.top - height - 8];
    const top = candidates.find(y => y >= 8 && y + height <= window.innerHeight - 8 &&
      (left + width < dock.left || left > dock.right || y + height < dock.top || y > dock.bottom));
    if (ui.hints.checked && window.innerWidth >= 600 && bounds.bottom > 0 &&
        bounds.top < window.innerHeight && top !== undefined) {
      if (card.parentNode !== root) root.append(card);
      card.style.left = left + "px";
      card.style.top = top + "px";
    } else if (card.parentNode !== ui.inlineReview) {
      ui.inlineReview.append(card);
    }
  }

  function endReview() {
    current = null;
    ui.review.hidden = true;
    refresh();
  }

  function review(item, focus) {
    const list = reviewList();
    if (!item || !list.includes(item)) { endReview(); return; }
    current = item;
    const index = list.indexOf(item);
    ui.counter.textContent = "Review " + (index + 1) + " of " + list.length;
    ui.question.textContent = item.field.label || item.field.name || "Application field";
    ui.reason.textContent = item.reason || "Check your answer in this field.";
    ui.prev.disabled = index === 0;
    ui.next.disabled = index === list.length - 1;
    ui.review.hidden = false;
    refresh();
    positionReview();
    if (focus) {
      item.el.scrollIntoView({ block: "center", behavior: "instant" });
      item.el.focus({ preventScroll: true });
      positionReview();
    }
  }

  ui.start.onclick = () => review(reviewList()[0], true);
  ui.prev.onclick = () => { const list = reviewList(); review(list[list.indexOf(current) - 1], true); };
  ui.next.onclick = () => { const list = reviewList(); review(list[list.indexOf(current) + 1], true); };
  ui.stop.onclick = () => { endReview(); ui.start.focus(); };
  ui.done.onclick = () => {
    if (!current) return;
    const index = reviewList().indexOf(current);
    const el = current.el;
    el.removeAttribute("data-jobfill-manual");
    for (const prop of ["outline", "outline-offset", "box-shadow"]) el.style.removeProperty(prop);
    if (el.title.startsWith("JobFill review:")) el.removeAttribute("title");
    const list = reviewList();
    if (list.length) review(list[Math.min(index, list.length - 1)], true);
    else { endReview(); ui.tools.querySelector("summary").focus(); notify("Review complete"); }
  };

  function minimize(value) {
    endReview();
    ui.dock.hidden = value;
    ui.pill.hidden = !value;
    positionDock();
    (value ? ui.pill : ui.min).focus();
  }
  ui.min.onclick = () => minimize(true);
  ui.pill.onclick = () => minimize(false);
  ui.close.onclick = () => controller.remove();
  ui.hints.onchange = async () => {
    positionReview();
    try {
      await chrome.storage.local.set({ [JOBFILL_DEFAULTS.STORAGE_KEYS.SHOW_REVIEW_POPOVERS]: ui.hints.checked });
    } catch { notify("Could not save the field tip preference"); }
  };

  try { position = JSON.parse(sessionStorage.getItem("jobfill_dock_pos")); } catch {}
  if (!Number.isFinite(position?.top) || !Number.isFinite(position?.left)) position = null;
  ui.handle.onpointerdown = event => {
    if (event.button !== 0 || (event.target instanceof Element && event.target.closest("button"))) return;
    const rect = ui.float.getBoundingClientRect();
    drag = { dx: event.clientX - rect.left, dy: event.clientY - rect.top };
    ui.handle.setPointerCapture(event.pointerId);
  };
  ui.handle.onpointermove = event => {
    if (!drag) return;
    position = { left: event.clientX - drag.dx, top: event.clientY - drag.dy };
    positionDock();
    positionReview();
  };
  ui.handle.onlostpointercapture = () => {
    drag = null;
    const { left, top } = ui.float.getBoundingClientRect();
    position = { left, top };
    try { sessionStorage.setItem("jobfill_dock_pos", JSON.stringify(position)); } catch {}
  };
  const sizeObserver = new ResizeObserver(positionDock);
  sizeObserver.observe(ui.float);
  window.addEventListener("resize", () => { positionDock(); positionReview(); }, { signal: events.signal });
  window.addEventListener("scroll", positionReview, { capture: true, passive: true, signal: events.signal });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" && current) endReview();
  }, { signal: events.signal });

  function queueAttachment(field, data, photo) {
    if (!host.isConnected) return;
    attachments.push({ field, data, photo });
    refresh();
  }
  ui.skip.onclick = () => { attachments.shift(); refresh(); notify("File skipped"); };
  ui.attach.onclick = () => {
    const file = attachments.shift();
    if (!file) return;
    const source = file.photo ? "rule" : "ai";
    if (jobfillFillFile(file.field, file.data)) {
      if (!file.photo) {
        attachedResume = file.data.filename || file.data.role;
        if (loggedAppId) syncApplicationLog();
      }
      jobfillMarkFilled(file.field, source);
      if (totals) totals[source]++;
      else pendingFileCounts[source]++;
      notify("File attached");
    } else {
      jobfillMarkManual(file.field, "Choose this file using the form’s upload control.");
      notify("Please attach this file manually");
    }
    refresh();
  };
  const pendingFileCounts = { rule: 0, ai: 0 };
  ui.later.onclick = () => { nextStep = null; refresh(); };
  ui.fillStep.onclick = () => {
    const run = nextStep;
    nextStep = null;
    refresh();
    run?.();
  };
  ui.undo.onclick = () => {
    const count = jobfillUndoFill();
    for (const item of window._jobfillManualFields || []) {
      item.el.removeAttribute("data-jobfill-manual");
      item.el.style.removeProperty("outline");
      item.el.style.removeProperty("outline-offset");
      if (item.el.title.startsWith("JobFill review:")) item.el.removeAttribute("title");
    }
    window._jobfillManualFields = [];
    endReview();
    attachments.length = 0;
    nextStep = null;
    totals = null;
    fields = [];
    ui.kept.hidden = ui.metrics.hidden = ui.tools.hidden = ui.step.hidden = ui.start.hidden = ui.attachment.hidden = ui.trackerBar.hidden = true;
    setStatus(count + (count === 1 ? " field restored" : " fields restored"), "done");
    ui.min.focus();
  };

  function updateTrackerBar() {
    if (!loggedAppId || !trackedStatus) {
      ui.trackerBar.hidden = true;
      return;
    }
    ui.trackerBar.hidden = false;
    const isDraft = trackedStatus === "Draft";
    ui.trackerText.textContent = isDraft ? "Draft in tracker" : `Tracked: ${trackedStatus}`;
    ui.trackerBar.dataset.status = trackedStatus.toLowerCase();
    ui.markAppliedBtn.hidden = !isDraft;
    ui.markAppliedBtn.disabled = false;
  }

  async function promoteToApplied(reason = "manual") {
    if (!loggedAppId || trackedStatus !== "Draft" || loggingInFlight) return false;
    loggingInFlight = true;
    ui.markAppliedBtn.disabled = true;
    try {
      const today = new Date().toISOString().split("T")[0];
      const result = await chrome.runtime.sendMessage({
        action: "logApplication",
        application: {
          id: loggedAppId,
          status: "Applied",
          appliedDate: today,
        },
      });
      if (!result?.ok) {
        ui.markAppliedBtn.disabled = false;
        return false;
      }
      trackedStatus = result.application?.status || "Applied";
      pendingSubmitAt = 0;
      updateTrackerBar();
      notify(
        reason === "manual"
          ? "Marked as Applied in tracker"
          : "Submission detected — marked Applied"
      );
      return true;
    } catch {
      ui.markAppliedBtn.disabled = false;
      return false;
    } finally {
      loggingInFlight = false;
    }
  }

  ui.markAppliedBtn.onclick = () => {
    promoteToApplied("manual");
  };

  function bindSubmitDetection() {
    if (submitWatcherBound) return;
    submitWatcherBound = true;

    const checkConfirmation = () => {
      if (!loggedAppId || trackedStatus !== "Draft") return;
      if (jobfillDetectSubmissionConfirmation()) {
        promoteToApplied("confirmation");
      }
    };

    document.addEventListener(
      "submit",
      (event) => {
        if (!loggedAppId || trackedStatus !== "Draft") return;
        const form = event.target;
        if (form instanceof HTMLFormElement && form.checkValidity && !form.checkValidity()) return;
        pendingSubmitAt = Date.now();
        if (!event.defaultPrevented) {
          promoteToApplied("submit");
        } else {
          setTimeout(checkConfirmation, 1200);
        }
      },
      { capture: true, signal: events.signal }
    );

    document.addEventListener(
      "click",
      (event) => {
        if (!loggedAppId || trackedStatus !== "Draft") return;
        const target = event.target instanceof Element ? event.target.closest("button, input[type='submit']") : null;
        if (!target || !jobfillIsSubmitControl(target)) return;
        const form = target.closest("form");
        if (form && form.checkValidity && !form.checkValidity()) return;
        pendingSubmitAt = Date.now();
        setTimeout(checkConfirmation, 1200);
      },
      { capture: true, passive: true, signal: events.signal }
    );

    const confirmObserver = new MutationObserver(() => {
      if (!pendingSubmitAt || Date.now() - pendingSubmitAt > 30000) return;
      checkConfirmation();
    });
    confirmObserver.observe(document.body || document.documentElement, {
      childList: true,
      subtree: true,
    });
    events.signal.addEventListener("abort", () => confirmObserver.disconnect(), { once: true });
    window.addEventListener("popstate", checkConfirmation, { signal: events.signal });
    window.addEventListener("hashchange", checkConfirmation, { signal: events.signal });
  }

  async function syncApplicationLog() {
    if (loggingInFlight || !jobfillIsLikelyJobApplicationPage()) return;

    loggingInFlight = true;
    const isFirstLogOnPage = !loggedAppId;
    try {
      const payload = {
        ...jobfillExtractAppInfo(),
        ...(loggedAppId ? { id: loggedAppId } : {}),
        ...(attachedResume ? { selectedResume: attachedResume } : {}),
      };
      const result = await chrome.runtime.sendMessage({ action: "logApplication", application: payload });
      if (!result?.ok) return;
      if (result.application?.id) loggedAppId = result.application.id;
      trackedStatus = result.application?.status || "Draft";
      updateTrackerBar();
      bindSubmitDetection();

      if (isFirstLogOnPage && trackedStatus === "Draft") {
        try {
          const toastKey = "jobfill_autolog_toast_count";
          const stored = await chrome.storage.local.get(toastKey);
          const count = Number(stored[toastKey] || 0);
          if (count < 3) {
            await chrome.storage.local.set({ [toastKey]: count + 1 });
            notify("Saved as Draft in tracker");
          }
        } catch {}
      }
    } catch {
      // Silent fail for background auto-logging
    } finally {
      loggingInFlight = false;
    }
  }

  const controller = {
    setStatus,
    showSummary(counts, scannedFields) {
      if (!host.isConnected) return;
      fields = scannedFields;
      jobfillSetupMultiStepObserver(controller, fields, events.signal);
      totals = {
        rule: counts.rule + pendingFileCounts.rule,
        memory: counts.memory || 0,
        ai: counts.ai + pendingFileCounts.ai,
      };
      ui.metrics.hidden = ui.tools.hidden = false;
      ui.kept.hidden = !counts.skipped;
      ui.kept.textContent = counts.skipped + (counts.skipped === 1 ? " existing answer kept" : " existing answers kept");
      ui.undo.disabled = !window._jobfillSnapshot.size;
      refresh();
      if (totals.rule + totals.memory + totals.ai > 0) {
        syncApplicationLog();
      }
    },
    promptPhotoAttach(field, photo) { queueAttachment(field, photo, true); },
    promptResumeAttach(field, resume) { queueAttachment(field, resume, false); },
    showNextStepPrompt(count, run) {
      nextStep = run;
      ui.stepTitle.textContent = count + " new fields on this step";
      refresh();
    },
    setShowReviewPopovers(value) { ui.hints.checked = value !== false; },
    handleFieldFocus(el) {
      if (!host.isConnected || ui.dock.hidden || !ui.hints.checked || attachments.length || current?.el === el || !totals) return;
      const item = reviewList().find(entry => entry.el === el);
      if (item) review(item, false);
    },
    remove() {
      events.abort();
      sizeObserver.disconnect();
      clearTimeout(noticeTimer);
      host.remove();
      if (_jobfillActiveBar === controller) _jobfillActiveBar = null;
    },
  };
  _jobfillActiveBar = controller;
  return controller;
}

// ---------- Multi-Step Form (Stepper / Wizard) Observer ----------

function jobfillSetupMultiStepObserver(badge, fields, signal) {
  const known = new Set(fields.map(field => field.id));
  let timer;
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (window._jobfillRunning) return;
      const added = jobfillScanFields().filter(field => !known.has(field.id));
      if (added.length < 2) return;
      added.forEach(field => known.add(field.id));
      badge.showNextStepPrompt(added.length, () => window.jobfillRun());
    }, 700);
  });
  observer.observe(document.body || document.documentElement, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"],
  });
  const onNavigation = () => {
    clearTimeout(timer);
    timer = setTimeout(() => window.jobfillRun(), 800);
  };
  window.addEventListener("popstate", onNavigation, { signal });
  window.addEventListener("hashchange", onNavigation, { signal });
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    observer.disconnect();
  }, { once: true });
}

// ---------- Restore / Undo Fill ----------

function jobfillUndoFill() {
  if (!window._jobfillSnapshot || window._jobfillSnapshot.size === 0) return 0;
  let count = 0;

  for (const [id, state] of window._jobfillSnapshot.entries()) {
    const el = jobfillFindElement(id);
    if (!el) continue;

    if (state.type === "select") {
      el.value = state.value;
      el.selectedIndex = state.selectedIndex;
      if (state.selected) Array.from(el.options).forEach((opt, i) => { opt.selected = !!state.selected[i]; });
    } else if (state.type === "check") {
      if ("checked" in el) el.checked = state.checked;
      else if (jobfillHasValue(el, "checkbox") !== state.checked) el.click();
    } else if (state.type === "contenteditable") {
      el.textContent = state.text;
    } else {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) continue;
      if (setter) setter.call(el, state.value);
      else el.value = state.value;
    }

    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.style.removeProperty("outline");
    el.removeAttribute("data-jobfill-filled");
    el.removeAttribute("data-jobfill-manual");
    count++;
  }

  window._jobfillSnapshot.clear();
  return count;
}

// ---------- Memory Storage ----------

function jobfillNormalizeQuestion(text) {
  if (typeof jobfillNormalizeQuestionKey === "function") {
    return jobfillNormalizeQuestionKey(text);
  }
  return String(text || "")
    .toLowerCase()
    .replace(/[*:?!]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

async function jobfillSaveToMemory(newEntries) {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.USER_MEMORY;
  const { [key]: existingMemory } = await chrome.storage.local.get(key);
  const memory = existingMemory || {};

  for (const [q, data] of Object.entries(newEntries)) {
    if (memory[q]) {
      memory[q].answer = data.answer;
      memory[q].lastUsed = data.lastUsed;
      memory[q].timesUsed = (memory[q].timesUsed || 0) + 1;
    } else {
      memory[q] = data;
    }
  }

  const entries = Object.entries(memory);
  if (entries.length > JOBFILL_DEFAULTS.MAX_MEMORY_ENTRIES) {
    entries.sort((a, b) => new Date(b[1].lastUsed).getTime() - new Date(a[1].lastUsed).getTime());
    const trimmed = Object.fromEntries(entries.slice(0, JOBFILL_DEFAULTS.MAX_MEMORY_ENTRIES));
    await chrome.storage.local.set({ [key]: trimmed });
  } else {
    await chrome.storage.local.set({ [key]: memory });
  }
}

// ---------- Job Context & Application Detection ----------

function jobfillDetectCaptcha() {
  const selectors = [
    "iframe[src*='recaptcha']",
    "iframe[src*='hcaptcha']",
    "iframe[src*='turnstile']",
    "div.g-recaptcha",
    "div.h-captcha",
    "[class*='cf-turnstile']",
  ];
  return selectors.some((sel) => document.querySelector(sel));
}

function jobfillExtractJobContext() {
  const candidates = [
    "[class*='job-description']",
    "[class*='jobDescription']",
    "#content",
    "main",
  ];
  for (const sel of candidates) {
    const el = document.querySelector(sel);
    if (el && el.textContent && el.textContent.trim().length > 200) {
      return jobfillTruncate(document.title + "\n" + el.textContent.trim(), 4000);
    }
  }
  return jobfillTruncate(document.title + "\n" + (document.body.innerText || ""), 2000);
}

function jobfillIsLikelyJobApplicationPage() {
  const url = `${location.pathname} ${location.search}`.toLowerCase();
  // Skip obvious auth/account pages where users shouldn't log a job application
  if (/\/(login|signin|sign-in|signup|sign-up|register|forgot-password|reset-password|logout)\b/i.test(url)) {
    return false;
  }
  return true;
}

function jobfillFormatSlug(slug) {
  return String(slug || "")
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function jobfillIsSubmitControl(el) {
  if (!el) return false;
  const label = String(
    el.getAttribute?.("aria-label") ||
      (el.tagName === "INPUT" ? el.value : el.textContent) ||
      ""
  )
    .replace(/\s+/g, " ")
    .trim();
  if (
    /\b(?:next|continue|save|back|previous|prev|cancel|close|review|preview|sign\s*in|log\s*in|login|register|search|filter|upload|attach|add|remove|delete|mark\s+applied)\b/i.test(
      label
    )
  ) {
    return false;
  }
  if (
    /\b(?:submit(?:\s+application)?|send\s+application|complete\s+application|finish\s+application|apply\s+now)\b/i.test(
      label
    )
  ) {
    return true;
  }
  if (el.getAttribute?.("type") === "submit" && el.closest?.("form")) {
    return true;
  }
  return false;
}

function jobfillDetectSubmissionConfirmation() {
  const url = `${location.pathname} ${location.search}`.toLowerCase();
  if (/\/(?:thank[-_]?you|confirmation|application[-_]?received|submitted|apply\/success)(?:\/|$|\?)/i.test(url)) {
    return true;
  }
  const nodes = document.querySelectorAll(
    "h1, h2, [role='alert'], [role='status'], [data-automation-id*='confirmation'], [data-automation-id*='thank']"
  );
  const confirmRe =
    /(?:thank\s+you|thanks)\s+for\s+(?:applying|your\s+application)|application\s+(?:has\s+been\s+)?(?:submitted|received)|we\s+(?:have\s+)?received\s+your\s+application/i;
  for (const node of nodes) {
    if (node.closest?.("[data-jobfill-toolbar]")) continue;
    const text = String(node.textContent || "").trim();
    if (text.length > 0 && text.length < 300 && confirmRe.test(text)) {
      return true;
    }
  }
  return false;
}

function jobfillExtractAppInfo() {
  let company = "";
  let role = "";

  const genericAtsNames = /^(greenhouse|lever|workday|ashby|smartrecruiters|icims|taleo|bamboohr|linkedin|indeed|jobfill|careers?)$/i;
  const rawTitle = (document.title || "").replace(/^\(\d+\)\s*/, "").trim();
  const cleanTitle = rawTitle
    .replace(/\s*[|\-–—]\s*(Greenhouse|Lever|Workday|Ashby|SmartRecruiters|LinkedIn|Indeed|Job Application|Careers?)\s*$/i, "")
    .trim();

  // Greenhouse-style: "Job Application for Software Engineer at Acme Corp"
  const ghMatch = cleanTitle.match(/^job application for\s+(.+?)\s+at\s+(.+)$/i);
  if (ghMatch) {
    role = ghMatch[1].trim();
    company = ghMatch[2].trim();
  } else {
    const parts = cleanTitle.split(/\s+[-–|—]\s+/);
    if (parts.length >= 2) {
      role = parts[0].trim();
      company = parts[1].trim();
    } else {
      role = cleanTitle;
    }
  }

  // Extract company from known ATS URL patterns
  const host = location.hostname.toLowerCase();
  const pathParts = location.pathname.split("/").filter(Boolean);
  if (/\.myworkdayjobs\.com$/i.test(host)) {
    const sub = host.split(".")[0];
    if (sub && !/^wd\d+$/i.test(sub)) company = jobfillFormatSlug(sub);
  } else if (/(boards|job-boards)\.greenhouse\.io$/i.test(host) && pathParts[0]) {
    company = jobfillFormatSlug(pathParts[0]);
  } else if (/jobs\.lever\.co$/i.test(host) && pathParts[0]) {
    company = jobfillFormatSlug(pathParts[0]);
  } else if (/jobs\.ashbyhq\.com$/i.test(host) && pathParts[0]) {
    company = jobfillFormatSlug(pathParts[0]);
  } else if (/jobs\.smartrecruiters\.com$/i.test(host) && pathParts[0]) {
    company = jobfillFormatSlug(pathParts[0]);
  }

  // Fallback to og:site_name only if it's not a generic ATS name
  if (!company) {
    const ogCompany = (document.querySelector("meta[property='og:site_name']")?.getAttribute("content") || "").trim();
    if (ogCompany && !genericAtsNames.test(ogCompany)) {
      company = ogCompany;
    }
  }

  // Prefer concise <h1> for job role if document.title was generic
  const h1Text = (document.querySelector("[data-automation-id='jobPostingHeader'], h1")?.textContent || "").trim();
  if (h1Text && h1Text.length >= 3 && h1Text.length <= 100 && !/^(apply|application|personal information|create account)$/i.test(h1Text)) {
    if (!role || /^job application$/i.test(role)) {
      role = h1Text;
    }
  }

  return {
    company: company || "Company from " + location.hostname.replace(/^www\./, ""),
    role: role || "Job Application",
    jobUrl: location.href,
    appliedDate: new Date().toISOString(),
    status: "Draft",
  };
}

function jobfillTruncate(str, max) {
  if (!str) return "";
  return str.length > max ? str.slice(0, max) + "…" : str;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ---------- Messaging Wrappers ----------

function jobfillRequestFieldMapping(fields, profile) {
  return chrome.runtime.sendMessage({
    action: "mapFields",
    fields: fields.map(({ id, label, placeholder, matchType, options, maxLength }) => ({
      id,
      label,
      placeholder,
      matchType,
      options,
      maxLength,
    })),
    profile,
  }).then((res) => {
    if (res && res.error) throw new Error(res.error);
    return (res && res.mapping) || {};
  });
}

function jobfillRequestWrittenAnswer(field, profile, jobContext) {
  return chrome.runtime.sendMessage({
    action: "writeAnswer",
    question: field.label,
    profile,
    jobContext,
  }).then((res) => {
    if (res && res.error) throw new Error(res.error);
    return res && res.answer;
  });
}

function jobfillRequestResume(jobContext) {
  return chrome.runtime.sendMessage({
    action: "chooseResume",
    jobContext,
  }).then((res) => {
    if (res && res.error) throw new Error(res.error);
    return res && res.resumeData;
  });
}

async function jobfillAppendLog(entry) {
  const key = JOBFILL_DEFAULTS.STORAGE_KEYS.LOG;
  const { [key]: existing } = await chrome.storage.local.get(key);
  const log = Array.isArray(existing) ? existing : [];
  log.unshift(entry);
  await chrome.storage.local.set({ [key]: log.slice(0, JOBFILL_DEFAULTS.MAX_LOG_ENTRIES) });
}

// Support Node.js testing environment if imported
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    jobfillTruncate,
    escapeHtml,
    jobfillNormalizeQuestion,
    jobfillIsSensitiveField,
    jobfillFindVisibleUploadTrigger,
    jobfillCreateBadge,
    jobfillExtractAppInfo,
    jobfillIsSubmitControl,
    jobfillDetectSubmissionConfirmation,
  };
}
