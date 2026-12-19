// tests/content.dom.test.js — jsdom integration tests for content.js, popup.js, and background.js
// Loads the real extension scripts inside jsdom to catch ReferenceErrors, TypeErrors,
// DOM interaction bugs, local memory matching order, Escape handling, and Draft->Applied flows.

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { JSDOM } = require("jsdom");

const ROOT = path.resolve(__dirname, "..");
const readScript = (name) => fs.readFileSync(path.join(ROOT, name), "utf8");

console.log("==============================================");
console.log(" Running JobFill jsdom Integration Test Suite");
console.log("==============================================");

let passed = 0;
let total = 0;

async function test(desc, fn) {
  total++;
  try {
    await fn();
    console.log(`  ✓ ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ✗ ${desc}`);
    console.error(`    ${err.stack || err.message}`);
  }
}

function createContentEnv(html, { url = "https://boards.greenhouse.io/acme/jobs/12345", storage = {}, onMessage = null } = {}) {
  const dom = new JSDOM(html, { url, pretendToBeVisual: true, runScripts: "outside-only" });
  const win = dom.window;
  const doc = win.document;

  win._jobfillNoAutoRun = true;

  // Polyfill APIs jsdom omits
  win.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  if (!win.CSS) win.CSS = {};
  win.CSS.escape = (s) => String(s).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  win.HTMLElement.prototype.scrollIntoView = function () {};
  win.HTMLElement.prototype.getBoundingClientRect = function () {
    return { x: 20, y: 20, left: 20, top: 20, right: 220, bottom: 56, width: 200, height: 36 };
  };
  win.HTMLElement.prototype.getClientRects = function () {
    return [{ left: 20, top: 20, width: 200, height: 36 }];
  };
  if (!win.InputEvent) win.InputEvent = win.Event;
  if (typeof win.crypto === "undefined") {
    win.crypto = require("crypto").webcrypto;
  }

  const memStore = { ...storage };
  const sentMessages = [];

  win.chrome = {
    runtime: {
      getURL: (p) => `chrome-extension://test-id/${p}`,
      onMessage: { addListener() {} },
      sendMessage: async (msg) => {
        sentMessages.push(msg);
        if (onMessage) return onMessage(msg, memStore);
        return { ok: true };
      },
    },
    storage: {
      local: {
        get: async (keys) => {
          if (!keys) return { ...memStore };
          const list = Array.isArray(keys) ? keys : [keys];
          const out = {};
          for (const k of list) out[k] = memStore[k];
          return out;
        },
        set: async (obj) => {
          Object.assign(memStore, obj);
        },
        remove: async (keys) => {
          for (const k of Array.isArray(keys) ? keys : [keys]) delete memStore[k];
        },
      },
    },
  };

  // Evaluate scripts in order as Chrome injects them
  const ctx = dom.getInternalVMContext();
  ctx.chrome = win.chrome;
  vm.runInContext(readScript("constants.js"), ctx, { filename: "constants.js" });
  vm.runInContext(readScript("rules.js"), ctx, { filename: "rules.js" });
  vm.runInContext(readScript("content.js"), ctx, { filename: "content.js" });

  return { dom, win, doc, ctx, memStore, sentMessages };
}

(async () => {
  // 1. Regression test for content.js:1086 ReferenceError (`el` instead of `fileInputEl`)
  await test("jobfillFindVisibleUploadTrigger resolves label[for=...] without ReferenceError", () => {
    const { doc, ctx } = createContentEnv(`
      <label for="resume-input" id="resume-label">Upload Resume PDF</label>
      <input id="resume-input" type="file" style="display:none" />
    `);
    const fileInput = doc.getElementById("resume-input");
    const label = doc.getElementById("resume-label");
    const trigger = ctx.jobfillFindVisibleUploadTrigger(fileInput);
    assert.strictEqual(trigger, label, "Must return matching <label for='resume-input'>");
  });

  // 2. Regression test for content.js:1526 TypeError (`ui.dialog.open`)
  await test("pressing Escape during field review closes review without TypeError", () => {
    const { win, doc, ctx } = createContentEnv(`
      <label for="q1">Favorite programming language</label>
      <input id="q1" type="text" />
    `);
    const badge = ctx.jobfillCreateBadge();
    const el = doc.getElementById("q1");
    el.setAttribute("data-jobfill-manual", "true");
    win._jobfillManualFields = [{ el, field: { id: "jobfill-1", label: "Favorite programming language" }, reason: "Needs input" }];
    badge.showSummary({ rule: 0, memory: 0, ai: 0, manual: 1, skipped: 0 }, [{ id: "jobfill-1" }]);

    const host = doc.querySelector("[data-jobfill-toolbar]");
    const shadow = host.shadowRoot;
    const startBtn = shadow.getElementById("start");
    const reviewCard = shadow.getElementById("review");
    assert.strictEqual(reviewCard.hidden, true);

    startBtn.click();
    assert.strictEqual(reviewCard.hidden, false, "Review card should be visible");

    // Dispatch Escape — previously threw TypeError: Cannot read properties of undefined (reading 'open')
    let threw = false;
    try {
      win.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    } catch (e) {
      threw = true;
    }
    assert.strictEqual(threw, false, "Escape must not throw");
    assert.strictEqual(reviewCard.hidden, true, "Review card should hide on Escape");
    badge.remove();
  });

  // 3. Local USER_MEMORY matching runs BEFORE calling Gemini
  await test("matches USER_MEMORY locally for text, select, and radio before calling Gemini", async () => {
    const profile = {
      personal_info: { name: "Alex Morgan", email: "alex@example.com" },
    };
    const memory = {
      "what are your salary expectations": {
        answer: "$150,000 base",
        lastUsed: "2026-12-01T00:00:00Z",
        timesUsed: 3,
      },
      "preferred work arrangement": {
        answer: "Remote",
        lastUsed: "2026-12-01T00:00:00Z",
        timesUsed: 2,
      },
      "are you comfortable with occasional travel": {
        answer: "Yes",
        lastUsed: "2026-12-01T00:00:00Z",
        timesUsed: 1,
      },
      "do you have a valid driver license": {
        answer: "Yes",
        lastUsed: "2026-12-01T00:00:00Z",
        timesUsed: 1,
      },
    };

    const { win, doc, sentMessages } = createContentEnv(
      `
      <form>
        <label for="email">Email</label>
        <input id="email" type="email" />

        <label for="salary">What are your salary expectations?</label>
        <input id="salary" type="text" />

        <label for="arrangement">Preferred work arrangement</label>
        <select id="arrangement">
          <option value="">Select...</option>
          <option value="onsite">On-site</option>
          <option value="remote">Remote</option>
        </select>

        <fieldset>
          <legend>Are you comfortable with occasional travel?</legend>
          <label><input type="radio" name="travel" value="yes" /> Yes</label>
          <label><input type="radio" name="travel" value="no" /> No</label>
        </fieldset>

        <fieldset>
          <legend>Do you have a valid driver license?</legend>
          <label><input type="radio" name="dl" value="yes" /> Yes</label>
          <label><input type="radio" name="dl" value="no" /> No</label>
        </fieldset>

        <label for="unknown">Security clearance level</label>
        <input id="unknown" type="text" />
      </form>
      `,
      {
        storage: {
          jobfill_profile: profile,
          jobfill_user_memory: memory,
        },
        onMessage: async (msg) => {
          if (msg.action === "mapFields") {
            const mapping = {};
            for (const f of msg.fields) mapping[f.id] = "[NEEDS YOUR INPUT]";
            return { mapping };
          }
          if (msg.action === "logApplication") {
            return { ok: true, application: { id: "app-1", status: msg.application.status || "Draft" } };
          }
          return { ok: true };
        },
      }
    );

    await win.jobfillRun();

    // Profile rule filled email
    assert.strictEqual(doc.getElementById("email").value, "alex@example.com");
    assert.strictEqual(doc.getElementById("email").getAttribute("data-jobfill-filled"), "rule");

    // Memory filled salary, arrangement, and travel radio locally
    assert.strictEqual(doc.getElementById("salary").value, "$150,000 base");
    assert.strictEqual(doc.getElementById("salary").getAttribute("data-jobfill-filled"), "memory");
    assert.strictEqual(doc.getElementById("arrangement").value, "remote");
    assert.strictEqual(doc.getElementById("arrangement").getAttribute("data-jobfill-filled"), "memory");
    const travelYes = doc.querySelector("input[name='travel'][value='yes']");
    assert.strictEqual(travelYes.checked, true);
    assert.strictEqual(travelYes.getAttribute("data-jobfill-filled"), "memory");

    // Sensitive field (driver license) must NOT be auto-filled from memory
    const dlYes = doc.querySelector("input[name='dl'][value='yes']");
    assert.strictEqual(dlYes.checked, false, "Sensitive driver license question must not autofill from memory");

    // Gemini mapFields must NOT receive profile-matched or memory-matched fields
    const mapCalls = sentMessages.filter((m) => m.action === "mapFields");
    assert.strictEqual(mapCalls.length, 1);
    const sentLabels = mapCalls[0].fields.map((f) => f.label);
    assert.ok(!sentLabels.includes("Email"), "Email should not be sent to Gemini");
    assert.ok(!sentLabels.includes("What are your salary expectations?"), "Memory-matched salary should not be sent to Gemini");
    assert.ok(!sentLabels.includes("Preferred work arrangement"), "Memory-matched select should not be sent to Gemini");
    assert.ok(!sentLabels.includes("Are you comfortable with occasional travel?"), "Memory-matched radio should not be sent to Gemini");
    assert.ok(sentLabels.includes("Security clearance level"), "Unknown field should go to Gemini");

    // Verify 4-column dock metric includes Saved count = 3
    const shadow = doc.querySelector("[data-jobfill-toolbar]").shadowRoot;
    assert.strictEqual(shadow.getElementById("local").textContent, "1");
    assert.strictEqual(shadow.getElementById("saved").textContent, "3");
    assert.strictEqual(shadow.getElementById("savedWrap").hidden, false);
    assert.strictEqual(shadow.getElementById("metrics").dataset.cols, "4");
  });

  // 4. Draft -> Applied lifecycle (dock button + submit detection + non-downgrade)
  await test("logs as Draft on fill and promotes to Applied on Mark Applied click", async () => {
    const trackerCalls = [];
    const { win, doc } = createContentEnv(
      `
      <title>Job Application for Software Engineer at Acme Corp</title>
      <form><label for="name">Full Name</label><input id="name" type="text" /></form>
      `,
      {
        storage: { jobfill_profile: { personal_info: { name: "Alex Morgan" } } },
        onMessage: async (msg) => {
          if (msg.action === "logApplication") {
            trackerCalls.push(msg.application);
            return {
              ok: true,
              application: { id: "app-42", status: msg.application.status || "Draft" },
            };
          }
          return { ok: true };
        },
      }
    );

    await win.jobfillRun();
    await new Promise((r) => setTimeout(r, 20));

    assert.strictEqual(trackerCalls.length, 1);
    assert.strictEqual(trackerCalls[0].status, "Draft", "Initial auto-log must be Draft");

    const shadow = doc.querySelector("[data-jobfill-toolbar]").shadowRoot;
    const trackerBar = shadow.getElementById("trackerBar");
    const markBtn = shadow.getElementById("markAppliedBtn");
    assert.strictEqual(trackerBar.hidden, false);
    assert.strictEqual(markBtn.hidden, false);
    assert.strictEqual(shadow.getElementById("trackerText").textContent, "Draft in tracker");

    markBtn.click();
    await new Promise((r) => setTimeout(r, 20));

    assert.strictEqual(trackerCalls.length, 2);
    assert.strictEqual(trackerCalls[1].id, "app-42");
    assert.strictEqual(trackerCalls[1].status, "Applied");
    assert.strictEqual(markBtn.hidden, true);
    assert.strictEqual(shadow.getElementById("trackerText").textContent, "Tracked: Applied");
  });

  // 5. Submit event promotes Draft -> Applied; non-submit buttons are ignored
  await test("promotes Draft to Applied on valid form submit and ignores Next buttons", async () => {
    const trackerCalls = [];
    const { win, doc, ctx } = createContentEnv(
      `
      <form id="appForm">
        <label for="name">Full Name</label><input id="name" type="text" required />
        <button type="button" id="nextBtn">Next</button>
        <button type="submit" id="submitBtn">Submit Application</button>
      </form>
      `,
      {
        storage: { jobfill_profile: { personal_info: { name: "Alex Morgan" } } },
        onMessage: async (msg) => {
          if (msg.action === "logApplication") {
            trackerCalls.push(msg.application);
            return { ok: true, application: { id: "app-99", status: msg.application.status || "Draft" } };
          }
          return { ok: true };
        },
      }
    );

    assert.strictEqual(ctx.jobfillIsSubmitControl(doc.getElementById("nextBtn")), false);
    assert.strictEqual(ctx.jobfillIsSubmitControl(doc.getElementById("submitBtn")), true);

    await win.jobfillRun();
    await new Promise((r) => setTimeout(r, 20));
    assert.strictEqual(trackerCalls[0].status, "Draft");

    const form = doc.getElementById("appForm");
    form.dispatchEvent(new win.Event("submit", { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 20));

    assert.strictEqual(trackerCalls.length, 2, "Form submit must promote Draft to Applied");
    assert.strictEqual(trackerCalls[1].status, "Applied");
  });

  // 6. Confirmation banner detection
  await test("detects submission confirmation headings accurately without matching toolbar", () => {
    const { doc, ctx } = createContentEnv(`<h1>Thank you for applying!</h1>`);
    assert.strictEqual(ctx.jobfillDetectSubmissionConfirmation(), true);

    const { doc: doc2, ctx: ctx2 } = createContentEnv(`<h1>Software Engineer — Acme Corp</h1>`);
    assert.strictEqual(ctx2.jobfillDetectSubmissionConfirmation(), false);
    assert.ok(doc && doc2);
  });

  // 7. Popup closes on Fill success and stays open on failure
  await test("popup.js calls window.close() after successful Fill and stays open on error", async () => {
    const popupHtml = fs.readFileSync(path.join(ROOT, "popup.html"), "utf8");
    const runPopupTest = async (tabUrl, shouldFail) => {
      const dom = new JSDOM(popupHtml, { url: "chrome-extension://test-id/popup.html", runScripts: "outside-only" });
      const win = dom.window;
      let closed = false;
      win.close = () => {
        closed = true;
      };
      win.chrome = {
        runtime: {
          getURL: (p) => `chrome-extension://test-id/${p}`,
          openOptionsPage() {},
        },
        storage: {
          local: {
            get: async () => ({}),
            set: async () => {},
          },
        },
        tabs: {
          query: async () => [{ id: 7, url: tabUrl }],
          create() {},
          sendMessage: async () => ({ ok: false }),
        },
        scripting: {
          executeScript: async () => {
            if (shouldFail) throw new Error("Cannot access contents of url");
          },
        },
      };
      const ctx = dom.getInternalVMContext();
      ctx.chrome = win.chrome;
      vm.runInContext(readScript("constants.js"), ctx, { filename: "constants.js" });
      vm.runInContext(readScript("popup.js"), ctx, { filename: "popup.js" });
      win.document.dispatchEvent(new win.Event("DOMContentLoaded"));
      await new Promise((r) => setTimeout(r, 25));

      win.document.getElementById("fillBtn").click();
      await new Promise((r) => setTimeout(r, 25));
      return { closed, statusText: win.document.getElementById("statusText").textContent };
    };

    const okRes = await runPopupTest("https://jobs.lever.co/acme/123", false);
    assert.strictEqual(okRes.closed, true, "Popup should close when Fill succeeds");

    const errRes = await runPopupTest("https://jobs.lever.co/acme/123", true);
    assert.strictEqual(errRes.closed, false, "Popup must stay open when Fill fails");
    assert.match(errRes.statusText, /Failed/i);
  });

  // 8. background.js handleTestApiKey uses passed/stored model and key override
  await test("handleTestApiKey tests the user's configured model and API key override", async () => {
    const bg = require("../background.js");
    const prevChrome = global.chrome;
    const prevFetch = global.fetch;
    let calledUrl = "";
    let calledKey = "";

    global.chrome = {
      storage: {
        local: {
          get: async () => ({
            jobfill_api_key: "stored-key",
            jobfill_mapping_model: "stored-custom-model",
          }),
        },
      },
    };
    global.fetch = async (url, opts) => {
      calledUrl = String(url);
      calledKey = opts.headers["x-goog-api-key"];
      return {
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }),
      };
    };

    try {
      const res1 = await bg.handleTestApiKey();
      assert.strictEqual(res1.modelUsed, "stored-custom-model");
      assert.match(calledUrl, /\/stored-custom-model:generateContent$/);
      assert.strictEqual(calledKey, "stored-key");

      const res2 = await bg.handleTestApiKey({ apiKey: "unsaved-key", model: "unsaved-pro-model" });
      assert.strictEqual(res2.modelUsed, "unsaved-pro-model");
      assert.match(calledUrl, /\/unsaved-pro-model:generateContent$/);
      assert.strictEqual(calledKey, "unsaved-key");
    } finally {
      global.chrome = prevChrome;
      global.fetch = prevFetch;
    }
  });

  console.log("==============================================");
  console.log(` Summary: ${passed}/${total} DOM/integration tests passed!`);
  console.log("==============================================");

  if (passed !== total) process.exit(1);
})();
