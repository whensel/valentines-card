"use strict";

(() => {
  const dataEl = document.getElementById("card-data");
  const qEl = document.getElementById("q");
  const yesBtn = document.getElementById("yes");
  const noBtn = document.getElementById("no");
  const createAnotherLink = document.getElementById("create-another");
  const buttonsWrap = document.getElementById("buttons");

  if (!dataEl || !qEl || !yesBtn || !noBtn || !createAnotherLink || !buttonsWrap) return;

  let parsed;
  try {
    parsed = JSON.parse(dataEl.textContent || "{}");
  } catch {
    return;
  }

  const questions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (!questions.length) return;

  // Keep everything within viewport (no scrolling)
  document.documentElement.style.overflow = "hidden";
  document.body.style.overflow = "hidden";

  // --- Cute "ok fine" overlay phrases ---
const okPhrases = [
  "Okay okay 😭💘 I love you.",
  "Fine 😩💖 you win.",
  "Alright 🥰 I’m in.",
  "Okay 😌💞 I’ll play along.",
  "Welp 😭💕 yes for you.",
  "Okay 😅💗 I can’t resist.",
  "Fine 🏳️💝 I surrender.",
  "Okay 😌💘 I wanted to anyway.",
  "Alright 🤝💗 you got me.",
  "Okay 😘💖 too cute.",
  "Ugh okay 😩💞 I adore you.",
  "Okay 🙈💗 yes, obviously.",
  "Alright 😭💘 I’m done fighting.",
  "Fine 🥹💖 anything for you.",
  "Okay 🏆💝 you win!",
  "Alright 😵‍💫💘 impossible to say no.",
  "Okay 😇💞 I like you too much.",
  "Alright 😏💗 yes, my person.",
  "Welp 😅💘 yes, I’m yours.",
  "Okay YES 😍💖"
];

  function pickOkPhrase() {
    return okPhrases[Math.floor(Math.random() * okPhrases.length)];
  }

  // --- Behavior knobs ---
  const minPad = 16;
  const growthBase = 1.32;

  // --- State ---
  let idx = 0;
  let missClicks = 0;       // clicks NOT on yes
  let forceYesStep = 3;     // randomized 2..5 per question
  let interactionActive = true;
  let overlayEl = null;

  // "Last question mode": no NO button, plain centered YES, and no forcing/growth
  const originalYesClass = yesBtn.className;
  let isLastMode = false;

  // --- Portal NO out of .panel (avoids backdrop-filter clipping) ---
  const noHome = { parent: noBtn.parentNode, next: noBtn.nextSibling };
  let noPortaled = false;
  let noPlaceholder = null;

  function makePlaceholder(width, height) {
    const ph = document.createElement("span");
    ph.setAttribute("aria-hidden", "true");
    ph.style.display = "inline-block";
    ph.style.width = `${width}px`;
    ph.style.height = `${height}px`;
    ph.style.minWidth = `${width}px`;
    ph.style.minHeight = `${height}px`;
    return ph;
  }

  function portalNoToBody() {
    if (noPortaled) return;

    const w = Math.max(80, Math.round(noBtn.offsetWidth));
    const h = Math.max(36, Math.round(noBtn.offsetHeight));
    noPlaceholder = makePlaceholder(w, h);
    noHome.parent.insertBefore(noPlaceholder, noBtn);

    document.body.appendChild(noBtn);
    noPortaled = true;
  }

  function restoreNoToHome() {
    if (!noPortaled) return;

    if (noPlaceholder) {
      noPlaceholder.remove();
      noPlaceholder = null;
    }

    if (noHome.next && noHome.next.parentNode === noHome.parent) {
      noHome.parent.insertBefore(noBtn, noHome.next);
    } else {
      noHome.parent.appendChild(noBtn);
    }

    noPortaled = false;
  }

  // --- Utilities ---
  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function viewportSize() {
    return { width: window.innerWidth, height: window.innerHeight };
  }

  function noSize() {
    return {
      width: Math.max(80, Math.round(noBtn.offsetWidth)),
      height: Math.max(36, Math.round(noBtn.offsetHeight)),
    };
  }

  function boundsFor(buttonWidth, buttonHeight) {
    const viewport = viewportSize();
    return {
      minX: minPad,
      maxX: Math.max(minPad, viewport.width - buttonWidth - minPad),
      minY: minPad,
      maxY: Math.max(minPad, viewport.height - buttonHeight - minPad),
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
    };
  }

  function pointRectDistance(px, py, left, top, width, height) {
    const dx = Math.max(left - px, 0, px - (left + width));
    const dy = Math.max(top - py, 0, py - (top + height));
    return Math.hypot(dx, dy);
  }

  function rectsOverlap(a, b, gap = 0) {
    return !(
      a.left + a.width + gap <= b.left ||
      a.left >= b.left + b.width + gap ||
      a.top + a.height + gap <= b.top ||
      a.top >= b.top + b.height + gap
    );
  }

  function lockNoAt(left, top, width, height) {
    if (noBtn.style.display === "none") return;
    portalNoToBody();

    const bounds = boundsFor(width, height);
    const x = clamp(Math.round(left), bounds.minX, bounds.maxX);
    const y = clamp(Math.round(top), bounds.minY, bounds.maxY);

    noBtn.style.position = "fixed";
    noBtn.style.left = `${x}px`;
    noBtn.style.top = `${y}px`;
    noBtn.style.right = "auto";
    noBtn.style.bottom = "auto";
    noBtn.style.margin = "0";
    noBtn.style.width = `${width}px`;
    noBtn.style.height = `${height}px`;
    noBtn.style.transform = "none";
    noBtn.style.visibility = "visible";
    noBtn.style.zIndex = "9999";
  }

  function pointerOrigin(event, width, height) {
    const rect = noBtn.getBoundingClientRect();
    const bounds = boundsFor(width, height);

    const fallbackX = rect.left + width / 2;
    const fallbackY = rect.top + height / 2;

    const hasPointer =
      Number.isFinite(event.clientX) &&
      Number.isFinite(event.clientY) &&
      event.clientX >= 0 &&
      event.clientY >= 0 &&
      event.clientX <= bounds.viewportWidth &&
      event.clientY <= bounds.viewportHeight;

    return {
      x: hasPointer ? event.clientX : fallbackX,
      y: hasPointer ? event.clientY : fallbackY,
    };
  }

  // Jump target (far from pointer, avoids YES)
  function targetForNoJump(pointerX, pointerY, width, height) {
    const bounds = boundsFor(width, height);

    const avoidGap = 14;
    const yesRect = yesBtn.getBoundingClientRect();
    const yesBox = {
      left: yesRect.left - avoidGap,
      top: yesRect.top - avoidGap,
      width: yesRect.width + avoidGap * 2,
      height: yesRect.height + avoidGap * 2,
    };

    const current = noBtn.getBoundingClientRect();
    const currentPos = { left: current.left, top: current.top };

    const tries = 40;
    let best = null;

    for (let i = 0; i < tries; i += 1) {
      const left = Math.round(bounds.minX + Math.random() * (bounds.maxX - bounds.minX));
      const top = Math.round(bounds.minY + Math.random() * (bounds.maxY - bounds.minY));

      const candidateRect = { left, top, width, height };
      if (rectsOverlap(candidateRect, yesBox, 0)) continue;

      const movedEnough = Math.hypot(left - currentPos.left, top - currentPos.top) > 12;
      if (!movedEnough) continue;

      const score = pointRectDistance(pointerX, pointerY, left, top, width, height);
      if (!best || score > best.distance) best = { left, top, distance: score };
    }

    if (best) return best;

    const leftRaw =
      pointerX < bounds.viewportWidth / 2 ? pointerX + 40 : pointerX - width - 40;
    const topRaw =
      pointerY < bounds.viewportHeight / 2 ? pointerY + 40 : pointerY - height - 40;

    return {
      left: clamp(Math.round(leftRaw), bounds.minX, bounds.maxX),
      top: clamp(Math.round(topRaw), bounds.minY, bounds.maxY),
    };
  }

  // Drift target (repels away from pointer, tries angles to dodge YES/edges)
  function targetForNoDrift(pointerX, pointerY, width, height, currentLeft, currentTop) {
    const bounds = boundsFor(width, height);

    const avoidGap = 14;
    const yesRect = yesBtn.getBoundingClientRect();
    const yesBox = {
      left: yesRect.left - avoidGap,
      top: yesRect.top - avoidGap,
      width: yesRect.width + avoidGap * 2,
      height: yesRect.height + avoidGap * 2,
    };

    const cx = currentLeft + width / 2;
    const cy = currentTop + height / 2;

    let vx = cx - pointerX;
    let vy = cy - pointerY;
    const len = Math.hypot(vx, vy) || 1;
    vx /= len;
    vy /= len;

    const driftDist = 180;
    const baseAngle = Math.atan2(vy, vx);
    const angleOffsets = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, Math.PI];

    for (const off of angleOffsets) {
      const a = baseAngle + off;
      const dx = Math.cos(a) * driftDist;
      const dy = Math.sin(a) * driftDist;

      const left = clamp(Math.round(currentLeft + dx), bounds.minX, bounds.maxX);
      const top = clamp(Math.round(currentTop + dy), bounds.minY, bounds.maxY);

      const candidateRect = { left, top, width, height };
      if (!rectsOverlap(candidateRect, yesBox, 0)) return { left, top };
    }

    return {
      left: clamp(Math.round(currentLeft), bounds.minX, bounds.maxX),
      top: clamp(Math.round(currentTop), bounds.minY, bounds.maxY),
    };
  }

  function keepNoInViewport() {
    if (noBtn.style.position !== "fixed") return;
    const size = noSize();
    const rect = noBtn.getBoundingClientRect();
    lockNoAt(rect.left, rect.top, size.width, size.height);
  }

  // --- Overlay ---
  function removeOverlay() {
    if (!overlayEl) return;
    overlayEl.remove();
    overlayEl = null;
  }

  function setButtonsEnabled(enabled) {
    buttonsWrap.style.visibility = enabled ? "" : "hidden";
    buttonsWrap.style.pointerEvents = enabled ? "" : "none";
  }

  function showOverlay(message) {
    removeOverlay();

    interactionActive = false;
    setButtonsEnabled(false);

    overlayEl = document.createElement("div");
    overlayEl.className = "force-overlay";
    overlayEl.textContent = message;

    // Only progress when user clicks overlay
    overlayEl.addEventListener("click", () => {
      removeOverlay();
      setButtonsEnabled(true);
      interactionActive = true;
      proceedYes();
    });

    document.body.appendChild(overlayEl);
  }

  // --- NO drift (hover) ---
  let driftActive = false;
  let driftRaf = 0;
  let driftPointer = { x: 0, y: 0 };
  let driftPos = { left: 0, top: 0 };
  let driftTarget = { left: 0, top: 0 };

  function initNoFixedAtCurrent() {
    const size = noSize();
    const rect = noBtn.getBoundingClientRect();
    lockNoAt(rect.left, rect.top, size.width, size.height);
    driftPos.left = parseFloat(noBtn.style.left) || rect.left;
    driftPos.top = parseFloat(noBtn.style.top) || rect.top;
    driftTarget.left = driftPos.left;
    driftTarget.top = driftPos.top;
  }

  function driftTick() {
    if (!driftActive || !interactionActive || isLastMode) {
      driftRaf = 0;
      return;
    }

    const size = noSize();
    driftTarget = targetForNoDrift(
      driftPointer.x,
      driftPointer.y,
      size.width,
      size.height,
      driftPos.left,
      driftPos.top
    );

    const ease = 0.12; // slower drift
    driftPos.left += (driftTarget.left - driftPos.left) * ease;
    driftPos.top += (driftTarget.top - driftPos.top) * ease;

    lockNoAt(driftPos.left, driftPos.top, size.width, size.height);
    driftRaf = window.requestAnimationFrame(driftTick);
  }

  function startNoDrift(event) {
    if (!interactionActive) return;
    if (overlayEl) return;
    if (isLastMode) return;
    if (noBtn.style.display === "none") return;

    driftActive = true;
    initNoFixedAtCurrent();

    if (Number.isFinite(event.clientX) && Number.isFinite(event.clientY)) {
      driftPointer.x = event.clientX;
      driftPointer.y = event.clientY;
    }

    if (!driftRaf) driftRaf = window.requestAnimationFrame(driftTick);
  }

  function stopNoDrift() {
    driftActive = false;
    if (driftRaf) {
      window.cancelAnimationFrame(driftRaf);
      driftRaf = 0;
    }
  }

  // --- Last question styling/behavior ---
  function setLastQuestionMode(isLast) {
    isLastMode = isLast;

    if (isLast) {
      // Hide NO entirely
      stopNoDrift();
      restoreNoToHome();
      noBtn.style.display = "none";

      // Center YES
      buttonsWrap.style.justifyContent = "center";

      // Make YES plain/static (you add CSS for .final-yes)
      yesBtn.className = "final-yes";
      yesBtn.style.transform = "none";
    } else {
      // Restore normal mode
      noBtn.style.display = "";
      buttonsWrap.style.justifyContent = "";

      yesBtn.className = originalYesClass;
    }
  }

  // --- Per-question reset ---
  function resetPerQuestionState() {
    missClicks = 0;
    forceYesStep = randInt(2, 5);

    removeOverlay();
    setButtonsEnabled(true);
    interactionActive = true;

    // Restore buttons display (in case finish hid them)
    buttonsWrap.style.display = "";

    // Reset YES transform
    yesBtn.style.transform = "scale(1)";

    // Reset NO styling, then return it home
    noBtn.style.position = "static";
    noBtn.style.left = "";
    noBtn.style.top = "";
    noBtn.style.right = "";
    noBtn.style.bottom = "";
    noBtn.style.margin = "";
    noBtn.style.width = "";
    noBtn.style.height = "";
    noBtn.style.transform = "";
    noBtn.style.visibility = "";
    noBtn.style.zIndex = "";

    stopNoDrift();
    restoreNoToHome();

    // Reset last-mode flag; renderQuestion() will re-apply if needed
    setLastQuestionMode(false);
  }

  function renderQuestion() {
    resetPerQuestionState();

    qEl.textContent = questions[idx] || "";
    const isLast = idx === questions.length - 1;
    setLastQuestionMode(isLast);

    if (isLast) {
      yesBtn.textContent = "Absolutely yes!";
    } else if (idx === questions.length - 1) {
      yesBtn.textContent = "Absolutely yes";
      noBtn.textContent = "Still no";
    } else {
      yesBtn.textContent = "Yes";
      noBtn.textContent = "No";
    }
  }

  // --- Progression ---
  function finishCard() {
    interactionActive = false;
    removeOverlay();
    stopNoDrift();
    restoreNoToHome();

    // Hide buttons only (user asked final page buttons hidden)
    qEl.textContent = "Happy Valentines Day!";
    buttonsWrap.style.display = "none";

    createAnotherLink.hidden = false;

    // You can keep scrolling disabled; but restoring is fine:
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  }

  function proceedYes() {
    if (idx < questions.length - 1) {
      idx += 1;
      renderQuestion();
      return;
    }
    finishCard();
  }

  function countMissAndMaybeForce() {
    if (!interactionActive) return;
    if (isLastMode) return; // last question is static; only YES works

    missClicks += 1;

    if (missClicks >= forceYesStep) {
      showOverlay(pickOkPhrase());
      return;
    }

    const scale = Math.pow(growthBase, missClicks);
    yesBtn.style.transform = `scale(${scale.toFixed(3)})`;
  }

  // --- Events ---
  // Drift when hovering NO
  noBtn.addEventListener("pointerenter", (e) => startNoDrift(e));
  noBtn.addEventListener("pointermove", (e) => {
    if (!driftActive) startNoDrift(e);
    driftPointer.x = e.clientX;
    driftPointer.y = e.clientY;
  });
  noBtn.addEventListener("pointerleave", () => stopNoDrift());

  // Miss clicks anywhere else
  document.addEventListener("pointerdown", (event) => {
    if (!interactionActive) return;
    if (overlayEl && overlayEl.contains(event.target)) return;

    if (event.target === yesBtn || yesBtn.contains(event.target)) return;
    if (event.target === noBtn || noBtn.contains(event.target)) return;

    countMissAndMaybeForce();
  });

  // Jump away on NO click
  noBtn.addEventListener("pointerdown", (event) => {
    if (!interactionActive) return;
    if (isLastMode) return;

    event.preventDefault();
    event.stopPropagation();

    // Clicking NO counts as a miss too
    countMissAndMaybeForce();

    // If overlay triggered, do nothing else
    if (!interactionActive) return;

    stopNoDrift();

    const size = noSize();
    const origin = pointerOrigin(event, size.width, size.height);
    const target = targetForNoJump(origin.x, origin.y, size.width, size.height);

    lockNoAt(target.left, target.top, size.width, size.height);

    // Sync drift position so next hover drift is smooth
    driftPos.left = parseFloat(noBtn.style.left) || target.left;
    driftPos.top = parseFloat(noBtn.style.top) || target.top;
  });

  // YES always progresses
  yesBtn.addEventListener("click", () => {
    if (!interactionActive) return;
    proceedYes();
  });

  window.addEventListener("resize", () => {
    keepNoInViewport();
  });

  renderQuestion();
})();