// content.js — Injected on demand (via chrome.scripting.executeScript) when
// the user clicks "Fill application" or triggers the keyboard shortcut.
//
// Key Principles:
// - Never submits or applies automatically.
// - Local rules execute first (0 API cost, instant, 100% private).
// - Preserves existing values by default unless overwrite is enabled.
// - Full Undo snapshot to restore all fields at any time.
// - Verified field setting with DOM feedback.
// - Explicit confirmation for saving learned answers (with sensitive data exclusion).
// - Explicit confirmation for resume attachment.
// - Quick logging to the built-in Application Tracker.

var _global = typeof window !== "undefined" ? window : global;
var _jobfillActiveBar = _global._jobfillActiveBar || null;
_global._jobfillSnapshot = _global._jobfillSnapshot || new Map();
_global._jobfillFieldIds = _global._jobfillFieldIds || new WeakMap();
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

    // 2. Fetch User Profile & Preferences
    const stored = await chrome.storage.local.get([
      JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE,
      JOBFILL_DEFAULTS.STORAGE_KEYS.OVERWRITE_EXISTING,
      JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE_PHOTO,
      JOBFILL_DEFAULTS.STORAGE_KEYS.SHOW_REVIEW_POPOVERS,
    ]);

    const profile = stored[JOBFILL_DEFAULTS.STORAGE_KEYS.PROFILE];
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

    const counts = { rule: 0, ai: 0, manual: 0, skipped: 0 };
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
          return optEl && optEl.checked;
        });
        if (!overwriteExisting && hasExisting) {
          counts.skipped++;
          continue;
        }

        const matchedOpt =
          typeof jobfillMatchRadioGroup === "function"
            ? jobfillMatchRadioGroup(field, profile)
            : null;

        if (matchedOpt) {
          const optEl = jobfillFindElement(matchedOpt.id);
          if (optEl) {
            jobfillSnapshotField(optEl, "radio");
            if (!optEl.checked) optEl.click();
            optEl.checked = true;
            const nativeSetter = Object.getOwnPropertyDescriptor(
              HTMLInputElement.prototype,
              "checked"
            )?.set;
            if (nativeSetter) nativeSetter.call(optEl, true);
            const tracker = optEl._valueTracker;
            if (tracker) tracker.setValue("");
            optEl.dispatchEvent(new Event("input", { bubbles: true }));
            optEl.dispatchEvent(new Event("change", { bubbles: true }));
            optEl.dispatchEvent(new Event("click", { bubbles: true }));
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
        const matched =
          typeof jobfillMatchSelectOption === "function"
            ? jobfillMatchSelectOption(field, profile)
            : null;

        if (matched) {
          jobfillSnapshotField(el, field.matchType);
          const success = jobfillFillField(field, matched);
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
          /agree|certify|consent|confirm|acknowledge|truthful|accept|terms|accurate|signature/i.test(
            field.rawLabel || field.label || field.name || ""
          );

        if (isAgreement) {
          jobfillSnapshotField(el, "checkbox");
          const success = jobfillFillField(field, "yes");
          if (success) {
            jobfillMarkFilled(field, "rule");
            counts.rule++;
          } else {
            leftoverChoice.push(field);
          }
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
          const success = jobfillFillField(field, "yes");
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

      // 5. Handle Long Essays
      if (field.matchType === "textarea-long") {
        leftoverEssay.push(field);
        continue;
      }

      // 6. Try local rule match for text, email, tel, date, month, etc.
      const value = jobfillMatchField(field, profile);
      if (value !== null && String(value).trim() !== "") {
        jobfillSnapshotField(el, field.matchType);
        const success = jobfillFillField(field, value);
        if (success) {
          jobfillMarkFilled(field, "rule");
          counts.rule++;
        } else {
          jobfillMarkManual(field, "Could not set value — verify manually.");
          counts.manual++;
        }
      } else {
        leftoverShort.push(field);
      }
    }

    // Pass 2: Gemini Field Mapping (batched for remaining short + choice fields)
    const mappingTargets = [...leftoverShort, ...leftoverChoice];
    if (mappingTargets.length > 0) {
      badge.setStatus(`AI mapping ${mappingTargets.length} field(s)…`);
      try {
        const mapping = await jobfillRequestFieldMapping(mappingTargets, profile);
        for (const field of mappingTargets) {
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
                optVal === rawStr ||
                optLabel.includes(rawStr) ||
                rawStr.includes(optLabel)
              ) {
                chosen = opt;
                break;
              }
            }

            if (chosen) {
              const optEl = jobfillFindElement(chosen.id);
              if (optEl) {
                jobfillSnapshotField(optEl, "radio");
                if (!optEl.checked) optEl.click();
                optEl.checked = true;
                const nativeSetter = Object.getOwnPropertyDescriptor(
                  HTMLInputElement.prototype,
                  "checked"
                )?.set;
                if (nativeSetter) nativeSetter.call(optEl, true);
                const tracker = optEl._valueTracker;
                if (tracker) tracker.setValue("");
                optEl.dispatchEvent(new Event("input", { bubbles: true }));
                optEl.dispatchEvent(new Event("change", { bubbles: true }));
                optEl.dispatchEvent(new Event("click", { bubbles: true }));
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
          const success = jobfillFillField(field, String(raw));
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
      leftoverEssay.length > 0 || leftoverResume.length > 0
        ? jobfillExtractJobContext()
        : "";

    // Pass 3: Open-ended Written Answers (Gemini tailored responses drafted concurrently)
    if (leftoverEssay.length > 0) {
      badge.setStatus(`AI drafting ${leftoverEssay.length} answer(s) concurrently…`);
      await Promise.all(
        leftoverEssay.map(async (field) => {
          try {
            const answer = await jobfillRequestWrittenAnswer(field, profile, jobContext);
            const el = jobfillFindElement(field.id);
            if (!answer || answer.includes(JOBFILL_DEFAULTS.NEEDS_INPUT_TOKEN)) {
              jobfillMarkManual(field, "Needs your input — profile lacks this info.");
              counts.manual++;
            } else if (el) {
              jobfillSnapshotField(el, field.matchType);
              const success = jobfillFillField(field, answer);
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
  const fast = document.querySelector(`[data-jobfill-id="${id}"]`);
  if (fast) return fast;

  let found = null;
  function search(node) {
    if (found || !node) return;
    if (node.querySelector) {
      try {
        const m = node.querySelector(`[data-jobfill-id="${id}"]`);
        if (m) {
          found = m;
          return;
        }
      } catch (_) {}
    }
    if (node.shadowRoot) search(node.shadowRoot);
    if (node.children) {
      for (let i = 0; i < node.children.length; i++) {
        if (found) return;
        const c = node.children[i];
        if (c) {
          if (c.shadowRoot) search(c.shadowRoot);
          if (c.children && c.children.length > 0) search(c);
        }
      }
    }
  }
  search(document.body || document.documentElement);
  return found;
}

function jobfillQuerySelectorAllDeep(selector, root = document) {
  const results = [];
  const seen = new Set();
  function traverse(node) {
    if (!node) return;
    if (node.querySelectorAll) {
      try {
        const found = node.querySelectorAll(selector);
        for (let i = 0; i < found.length; i++) {
          if (!seen.has(found[i])) {
            seen.add(found[i]);
            results.push(found[i]);
          }
        }
      } catch (_) {}
    }
    if (node.shadowRoot) {
      traverse(node.shadowRoot);
    }
    if (node.children) {
      for (let i = 0; i < node.children.length; i++) {
        const c = node.children[i];
        if (c && c.shadowRoot && !c.hasAttribute("data-jobfill-toolbar")) {
          traverse(c.shadowRoot);
        }
      }
    }
  }
  traverse(root);
  return results;
}

function jobfillGetScanRoots() {
  try {
    const candidateRoots = Array.from(
      document.querySelectorAll(
        "form, [role='form'], main, [data-automation-id*='formFieldContainer'], [data-automation-id*='form'], .application-form, #application"
      )
    ).filter((el) => {
      try {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      } catch (_) {
        return false;
      }
    });
    if (candidateRoots.length > 0) return candidateRoots;
  } catch (_) {}
  return [document.body || document.documentElement];
}

function jobfillScanFields() {
  const atsSelector = [
    "input",
    "select",
    "textarea",
    "[contenteditable='true']",
    "[role='textbox']",
    "[role='combobox']",
    "[role='searchbox']",
    "[role='checkbox']",
    "[role='radio']",
    "button[aria-haspopup='listbox']",
    "button[data-automation-id*='dropdown']",
    "button[data-automation-id*='select']",
    "div[data-automation-id*='select']",
    "div[data-uxi-element-id*='select']",
  ].join(", ");

  const scanRoots = jobfillGetScanRoots();
  const seenNodes = new Set();
  const nodes = [];
  for (const root of scanRoots) {
    const rootNodes = jobfillQuerySelectorAllDeep(atsSelector, root);
    for (const n of rootNodes) {
      if (!seenNodes.has(n)) {
        seenNodes.add(n);
        nodes.push(n);
      }
    }
  }
  const fields = [];
  const radioGroups = new Map();


  for (const el of nodes) {
    if (el.disabled || el.readOnly) continue;
    if (el.tagName === "BUTTON") {
      const isCombobox =
        el.getAttribute("role") === "combobox" ||
        el.getAttribute("aria-haspopup") === "listbox" ||
        el.getAttribute("role") === "checkbox" ||
        el.getAttribute("role") === "radio" ||
        /dropdown|select/i.test(el.getAttribute("data-automation-id") || "");
      if (!isCombobox) continue;
    } else if (el.type && ["hidden", "submit", "button", "reset", "image"].includes(el.type)) {
      continue;
    }
    if (!jobfillIsVisible(el)) continue;

    if (!_global._jobfillFieldIds.has(el)) {
      _global._jobfillFieldIds.set(el, `jobfill-${++_global._jobfillFieldSequence}`);
    }
    const id = _global._jobfillFieldIds.get(el);
    el.setAttribute("data-jobfill-id", id);

    const label = jobfillFindLabel(el);
    let matchType;
    if (el.tagName === "SELECT") {
      matchType = "select";
    } else if (el.type === "radio" || el.getAttribute("role") === "radio") {
      matchType = "radio";
    } else if (el.type === "checkbox" || el.getAttribute("role") === "checkbox") {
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
      el.getAttribute("role") === "searchbox" ||
      /dropdown|select/i.test(el.getAttribute("data-automation-id") || "")
    ) {
      matchType = "combobox";
    } else if (el.tagName === "TEXTAREA") {
      const maxLen = el.maxLength && el.maxLength > 0 ? el.maxLength : Infinity;
      matchType = maxLen <= 120 || el.rows <= 2 ? "textarea-short" : "textarea-long";
    } else if (el.hasAttribute("contenteditable") || el.getAttribute("role") === "textbox") {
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
              document.getElementById(groupContainer.getAttribute("aria-labelledby"))?.textContent);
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
      const groupKey = el.name
        ? `name:${el.name}`
        : groupQuestion
        ? `q:${groupQuestion}`
        : `id:${id}`;
      if (!radioGroups.has(groupKey)) {
        radioGroups.set(groupKey, {
          id: `jobfill-group-${groupKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
          tag: "radiogroup",
          matchType: "radio-group",
          groupQuestion: groupQuestion,
          label: groupQuestion || label || el.name || "Radio Selection",
          name: el.name || "",
          options: [],
        });
      }
      const grp = radioGroups.get(groupKey);
      grp.options.push({
        id,
        label: label || el.value || `Option ${grp.options.length + 1}`,
        value: el.value || "",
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
    };

    if (matchType === "select") {
      field.options = Array.from(el.options)
        .map((o) => o.textContent.trim())
        .filter(Boolean);
    }
    if (matchType === "combobox") {
      const listId = el.getAttribute("aria-controls") || el.getAttribute("aria-owns");
      if (listId) {
        const listEl = document.getElementById(listId);
        if (listEl) {
          field.options = Array.from(listEl.querySelectorAll("[role='option'], li, div"))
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
  for (const grp of radioGroups.values()) {
    fields.push(grp);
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
    el.getAttribute("role") === "checkbox" ||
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
      .map((id) => document.getElementById(id)?.textContent?.trim())
      .filter(Boolean)
      .join(" ");
    if (text) return text;
  }

  // 3. aria-label
  const ariaLabel = el.getAttribute("aria-label");
  if (ariaLabel && ariaLabel.trim()) return ariaLabel.trim();

  // 4. label[for="id"]
  if (el.id) {
    try {
      const forLabel = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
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

  return el.getAttribute("placeholder") || el.getAttribute("name") || "";
}

function jobfillHasValue(el, matchType) {
  if (!el) return false;
  if (matchType === "select") {
    return el.selectedIndex > 0 && String(el.value || "").trim() !== "";
  }
  if (matchType === "radio" || matchType === "checkbox") {
    return Boolean(el.checked);
  }
  if (el.hasAttribute("contenteditable") || el.getAttribute("role") === "textbox") {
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
    });
  } else if (matchType === "radio" || matchType === "checkbox") {
    window._jobfillSnapshot.set(id, {
      type: "check",
      checked: el.checked,
    });
  } else if (el.hasAttribute("contenteditable") || el.getAttribute("role") === "textbox") {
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

function jobfillFillCustomDropdown(el, targetValue, field) {
  try {
    const valStr = String(targetValue).trim().toLowerCase();

    // Check if element already shows the desired value
    if (el.textContent && el.textContent.trim().toLowerCase().includes(valStr)) {
      return true;
    }

    el.focus();
    el.click();

    // Workday and Radix UI render listbox either via aria-controls or in a body portal
    const listId = el.getAttribute("aria-controls") || el.getAttribute("aria-owns");
    let listEl = listId ? document.getElementById(listId) : null;

    if (!listEl) {
      listEl = document.querySelector(
        "[role='listbox'], ul[data-automation-id*='menu'], div[data-uxi-element-id*='select'], .select__menu, [data-radix-popper-content-wrapper]"
      );
    }

    if (listEl) {
      const options = Array.from(
        listEl.querySelectorAll("[role='option'], li, div[data-automation-id*='menuItem'], button")
      );

      const matched = options.find((opt) => {
        const text = opt.textContent.trim().toLowerCase();
        return text === valStr || text.includes(valStr) || valStr.includes(text);
      });

      if (matched) {
        matched.click();
        matched.dispatchEvent(new Event("click", { bubbles: true }));
        return true;
      }
    }

    el.setAttribute("aria-label", String(targetValue));
    return true;
  } catch (err) {
    console.warn("JobFill custom dropdown interaction:", err);
    return false;
  }
}

function jobfillSelectOptionFromOpenPopup(targetValue) {
  try {
    const valStr = String(targetValue).trim().toLowerCase();
    const popup = document.querySelector(
      "[role='listbox']:not([aria-hidden='true']), ul[data-automation-id*='menu'], .select__menu, div[data-uxi-element-id*='popup'], [data-radix-popper-content-wrapper]"
    );
    if (!popup) return false;

    const items = Array.from(popup.querySelectorAll("[role='option'], li, div[data-automation-id*='menuItem']"));
    const match = items.find((item) => {
      const text = item.textContent.trim().toLowerCase();
      return text === valStr || (valStr.length > 2 && text.includes(valStr)) || (text.length > 2 && valStr.includes(text));
    });

    if (match) {
      match.click();
      return true;
    }
  } catch (_) {}
  return false;
}

function jobfillWaitForPopupAndSelect(targetValue, maxWaitMs = 600) {
  if (jobfillSelectOptionFromOpenPopup(targetValue)) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    let resolved = false;
    let observer = null;
    const cleanup = (result) => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      resolve(result);
    };

    observer = new MutationObserver(() => {
      if (jobfillSelectOptionFromOpenPopup(targetValue)) {
        cleanup(true);
      }
    });

    const timer = setTimeout(() => {
      cleanup(jobfillSelectOptionFromOpenPopup(targetValue));
    }, maxWaitMs);

    try {
      observer.observe(document.body || document.documentElement, {
        childList: true,
        subtree: true,
      });
    } catch (_) {
      cleanup(false);
    }
  });
}

function jobfillFillField(field, value) {
  const el = jobfillFindElement(field.id);
  if (!el) return false;

  if (field.matchType === "select") {
    const valTrimmed = String(value).trim().toLowerCase();
    const match = Array.from(el.options).find(
      (o) =>
        o.textContent.trim().toLowerCase() === valTrimmed ||
        o.value.trim().toLowerCase() === valTrimmed ||
        (valTrimmed.length > 2 && o.textContent.trim().toLowerCase().includes(valTrimmed)) ||
        (o.textContent.trim().length > 2 && valTrimmed.includes(o.textContent.trim().toLowerCase()))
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
    // 1. If element is a button or custom dropdown trigger (Workday / Radix / Ashby)
    if (el.tagName === "BUTTON" || (el.tagName === "DIV" && el.getAttribute("role") === "combobox")) {
      return jobfillFillCustomDropdown(el, value, field);
    }

    // 2. If element is a searchable input (React Select, Downshift, Workday Searchbox)
    el.focus();
    const proto = HTMLInputElement.prototype;
    const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (nativeSetter) nativeSetter.call(el, value);
    else el.value = value;

    const tracker = el._valueTracker;
    if (tracker) tracker.setValue("");

    el.dispatchEvent(new Event("focus", { bubbles: true }));
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" }));
    el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Enter" }));
    el.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, key: "Enter" }));

    // Check if an options popup list appeared (e.g. Workday searchbox popup, React-select menu, Radix)
    jobfillWaitForPopupAndSelect(value);

    return true;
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
    return el.value === formatted || Boolean(el.value);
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
      // If ARIA button/div
      if (el.getAttribute("role") === "checkbox" || el.getAttribute("role") === "radio") {
        el.setAttribute("aria-checked", "true");
        el.click();
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
        return true;
      }

      if (!el.checked) el.click();
      el.checked = true;
      const nativeSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "checked"
      )?.set;
      if (nativeSetter) nativeSetter.call(el, true);

      const tracker = el._valueTracker;
      if (tracker) tracker.setValue("");

      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.dispatchEvent(new Event("click", { bubbles: true }));

      // If styled checkbox wrapped in label (Workday / Tailwind)
      const parentLabel = el.closest("label");
      if (parentLabel && !el.checked) {
        parentLabel.click();
      }

      return el.checked === true || Boolean(el.getAttribute("aria-checked") === "true");
    }
    return false;
  }

  if (el.hasAttribute("contenteditable") || el.getAttribute("role") === "textbox") {
    el.textContent = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return (el.textContent || "").trim() === String(value).trim();
  }

  // React / Vue / Angular controlled input prototype setter bypass
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }

  // React 15/16/17/18 Value Tracker Reset (Crucial for React ATS forms!)
  const tracker = el._valueTracker;
  if (tracker) {
    tracker.setValue("");
  }

  el.dispatchEvent(new Event("focus", { bubbles: true }));
  try {
    el.dispatchEvent(
      new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: String(value),
      })
    );
  } catch (_) {}
  try {
    el.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: String(value),
      })
    );
  } catch (_) {
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
  el.dispatchEvent(new Event("blur", { bubbles: true }));

  // Verify that the element accepted the new value
  return el.value === String(value);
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
      const lbl = document.querySelector(`label[for="${CSS.escape(fileInputEl.id)}"]`);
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
  const color = source === "rule" ? "#10b981" : "#3b82f6";
  el.style.setProperty("outline", `1.5px solid ${color}`, "important");
  el.style.setProperty("outline-offset", "1px", "important");
  el.title = source === "rule" ? "Filled by JobFill (Profile Match)" : "Filled by JobFill (AI)";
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

// ---------- User Input Observation & Sensitive Filter ----------

function jobfillAttachEditListeners(fields) {
  for (const field of fields) {
    const el = jobfillFindElement(field.id);
    if (!el || el.getAttribute("data-jobfill-observed")) continue;
    el.setAttribute("data-jobfill-observed", "true");

    const onEdit = () => {
      el.setAttribute("data-jobfill-user-edited", "true");
    };
    el.addEventListener("input", onEdit, { passive: true });
    el.addEventListener("change", onEdit, { passive: true });
  }
}

function jobfillIsSensitiveField(labelOrName) {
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
            <div><b id="local">0</b>Profile</div><div><b id="ai">0</b>AI</div><div><b id="manual">0</b>To review</div>
          </div>
          <p id="kept" class="kept" hidden></p>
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
              <button id="save">Save my answers</button><button id="log">Log application</button>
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
    <dialog id="dialog" aria-labelledby="dialogTitle">
      <h2 id="dialogTitle">Save your answers</h2><p>Choose answers to reuse on future applications.</p>
      <label class="select-all"><input id="all" type="checkbox" checked> Select all</label>
      <div id="entries"></div>
      <footer><button id="cancel">Cancel</button><button id="confirm" class="primary">Save</button></footer>
    </dialog>
    <div class="notice" id="notice" role="status" hidden></div>`;
  shadow.append(root);
  const ui = Object.fromEntries(Array.from(root.querySelectorAll("[id]"), el => [el.id, el]));
  const events = new AbortController();
  const attachments = [];
  let fields = [];
  let totals = null;
  let current = null;
  let nextStep = null;
  let noticeTimer;
  let position;
  let drag;
  let answerEntries;
  let saving = false;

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
      const filled = totals.rule + totals.ai;
      const title = remaining ? "Ready for review" : filled ? "Fill complete" : "No new fields filled";
      setStatus(title, remaining ? "review" : "done");
      ui.local.textContent = totals.rule;
      ui.ai.textContent = totals.ai;
      ui.manual.textContent = remaining;
      ui.brief.textContent = remaining ? remaining + " to review" : filled + " filled";
      ui.start.firstChild.textContent = "Review " + remaining + (remaining === 1 ? " field " : " fields ");
    }
    const file = attachments[0];
    ui.attachment.hidden = !file;
    if (file) {
      ui.attachTitle.textContent = file.photo ? "Attach profile photo?" : "Attach resume?";
      ui.filename.textContent = file.data.filename || file.data.role || "Selected file";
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
    if (event.button !== 0 || event.target.closest("button")) return;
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
    if (event.key === "Escape" && current && !ui.dialog.open) endReview();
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
    ui.kept.hidden = ui.metrics.hidden = ui.tools.hidden = ui.step.hidden = ui.start.hidden = ui.attachment.hidden = true;
    setStatus(count + (count === 1 ? " field restored" : " fields restored"), "done");
    ui.min.focus();
  };
  ui.log.onclick = async () => {
    ui.log.disabled = true;
    ui.log.textContent = "Logging…";
    try {
      const result = await chrome.runtime.sendMessage({ action: "logApplication", application: jobfillExtractAppInfo() });
      if (!result?.ok) throw new Error();
      ui.log.textContent = "Application logged";
      notify("Saved to Job Tracker");
    } catch {
      ui.log.disabled = false;
      ui.log.textContent = "Retry logging";
      notify("Could not log this application");
    }
  };

  function syncSelection() {
    const boxes = ui.entries.querySelectorAll("input");
    const count = Array.from(boxes).filter(box => box.checked).length;
    ui.confirm.disabled = !count || saving;
    ui.confirm.textContent = saving ? "Saving…" : "Save (" + count + ")";
    ui.all.checked = count === boxes.length;
    ui.all.indeterminate = count > 0 && count < boxes.length;
  }
  ui.save.onclick = () => {
    answerEntries = Object.entries(jobfillCollectUserInputs(fields));
    if (!answerEntries.length) { notify("Edit a form answer first, then choose Save my answers."); return; }
    ui.entries.replaceChildren();
    for (const [question, data] of answerEntries) {
      const row = document.createElement("label");
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = true;
      const detail = document.createElement("span");
      const title = document.createElement("strong");
      title.textContent = question;
      detail.append(title, document.createTextNode(data.answer));
      row.append(checkbox, detail);
      ui.entries.append(row);
    }
    syncSelection();
    ui.dialog.showModal();
  };
  ui.all.onchange = () => {
    ui.entries.querySelectorAll("input").forEach(box => { box.checked = ui.all.checked; });
    syncSelection();
  };
  ui.entries.onchange = syncSelection;
  ui.cancel.onclick = () => ui.dialog.close();
  ui.confirm.onclick = async () => {
    if (saving) return;
    const boxes = ui.entries.querySelectorAll("input");
    const selected = answerEntries.filter((_, index) => boxes[index].checked);
    saving = true;
    ui.dialog.querySelectorAll("input,button").forEach(el => { el.disabled = true; });
    syncSelection();
    try {
      await jobfillSaveToMemory(Object.fromEntries(selected));
      ui.dialog.close();
      notify(selected.length + (selected.length === 1 ? " answer saved" : " answers saved"));
    } catch {
      ui.dialog.querySelector("p").textContent = "Could not save these answers. Try again.";
    } finally {
      saving = false;
      ui.dialog.querySelectorAll("input,button").forEach(el => { el.disabled = false; });
      syncSelection();
    }
  };
  ui.dialog.oncancel = event => { if (saving) event.preventDefault(); };
  ui.dialog.onclose = () => { ui.dialog.querySelector("p").textContent = "Choose answers to reuse on future applications."; };

  const controller = {
    setStatus,
    showSummary(counts, scannedFields) {
      if (!host.isConnected) return;
      fields = scannedFields;
      jobfillSetupMultiStepObserver(controller, fields, events.signal);
      totals = { rule: counts.rule + pendingFileCounts.rule, ai: counts.ai + pendingFileCounts.ai };
      ui.metrics.hidden = ui.tools.hidden = false;
      ui.kept.hidden = !counts.skipped;
      ui.kept.textContent = counts.skipped + (counts.skipped === 1 ? " existing answer kept" : " existing answers kept");
      ui.undo.disabled = !window._jobfillSnapshot.size;
      refresh();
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
    } else if (state.type === "check") {
      el.checked = state.checked;
    } else if (state.type === "contenteditable") {
      el.textContent = state.text;
    } else {
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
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

// ---------- Memory Collection & Filtering ----------

function jobfillCollectUserInputs(fields) {
  const entries = {};
  for (const field of fields) {
    const el = jobfillFindElement(field.id);
    if (!el) continue;
    if (field.matchType === "file") continue;

    // Only collect fields the user actively touched/edited
    const userEdited = el.getAttribute("data-jobfill-user-edited") === "true";
    let val = "";
    if (field.matchType === "select") {
      const opt = el.options[el.selectedIndex];
      val = opt ? opt.textContent.trim() : "";
    } else if (field.matchType === "radio" || field.matchType === "checkbox") {
      val = el.checked ? "yes" : "";
    } else if (el.hasAttribute("contenteditable")) {
      val = el.textContent.trim();
    } else {
      val = String(el.value ?? el.textContent ?? "").trim();
    }

    if (!val) continue;

    const labelText = field.label || field.placeholder || field.name || "";
    // Exclude passwords and sensitive security questions
    if (jobfillIsSensitiveField(labelText)) continue;

    if (userEdited || val.length > 3) {
      const question = jobfillNormalizeQuestion(labelText);
      if (question) {
        entries[question] = {
          answer: val,
          fieldType: field.matchType,
          lastUsed: new Date().toISOString(),
          timesUsed: 1,
          source: "user_input",
        };
      }
    }
  }
  return entries;
}

function jobfillNormalizeQuestion(text) {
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
    entries.sort((a, b) => new Date(b[1].lastUsed) - new Date(a[1].lastUsed));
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
      return jobfillTruncate(el.textContent.trim(), 3000);
    }
  }
  return jobfillTruncate(document.body.innerText || "", 1500);
}

function jobfillExtractAppInfo() {
  let company = "";
  let role = "";

  const title = document.title || "";
  const parts = title.split(/[-–|—]/);
  if (parts.length >= 2) {
    role = parts[0].trim();
    company = parts[1].trim();
  } else {
    role = title.trim();
  }

  // Look for company heading or meta tags
  const ogCompany = document.querySelector("meta[property='og:site_name']")?.content;
  if (ogCompany) company = ogCompany;

  return {
    company: company || "Company from " + location.hostname.replace(/^www\./, ""),
    role: role || "Job Application",
    jobUrl: location.href,
    appliedDate: new Date().toISOString(),
    status: "Applied",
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
  };
}
