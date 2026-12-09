window._jobfillNoAutoRun = true;

const step1 = document.getElementById("step1");
const step2 = document.getElementById("step2");
const nextBtn = document.getElementById("nextStepBtn");
const prevBtn = document.getElementById("prevStepBtn");

nextBtn.addEventListener("click", () => {
  step1.classList.add("hidden");
  step2.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

prevBtn.addEventListener("click", () => {
  step2.classList.add("hidden");
  step1.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
});

document.getElementById("sandboxFillBtn")?.addEventListener("click", () => {
  if (typeof window.jobfillRun === "function") {
    window.jobfillRun();
  }
});

document.getElementById("sandboxResetBtn")?.addEventListener("click", () => {
  if (typeof window.jobfillUndoFill === "function" && window._jobfillSnapshot && window._jobfillSnapshot.size > 0) {
    window.jobfillUndoFill();
  } else {
    document.querySelectorAll("input:not([type='radio']):not([type='checkbox']), textarea, select").forEach((el) => {
      el.value = "";
      el.style.removeProperty("outline");
      el.removeAttribute("data-jobfill-filled");
      el.removeAttribute("data-jobfill-manual");
    });
    document.querySelectorAll("input[type='radio'], input[type='checkbox']").forEach((el) => {
      el.checked = false;
      el.style.removeProperty("outline");
      el.removeAttribute("data-jobfill-filled");
      el.removeAttribute("data-jobfill-manual");
    });
  }
  if (window._jobfillActiveBar && typeof window._jobfillActiveBar.remove === "function") {
    window._jobfillActiveBar.remove();
  }
});
