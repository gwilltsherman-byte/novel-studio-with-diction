(() => {
  "use strict";

  if (!window.NovelLearning) return;
  let trigger = document.getElementById("journey-button");
  // Word tools opened on its own page gets a slim bar with the same Progress button.
  const standalone = !trigger && window.parent === window && /\/diction(?:\/index\.html|\/)?$/.test(location.pathname);
  if (!trigger && !standalone) return;

  if (standalone) {
    const bar = document.createElement("div");
    bar.className = "journey-standalone-bar";
    const home = document.createElement("a");
    home.textContent = "Novel Studio";
    home.href = new URL("../#word-tools", location.href).href;
    trigger = document.createElement("button");
    trigger.id = "journey-button";
    bar.append(home, trigger);
    document.body.prepend(bar);
  }

  const dialog = document.createElement("dialog");
  dialog.id = "learning-journey";
  dialog.setAttribute("aria-labelledby", "journey-title");
  dialog.innerHTML = `
    <header class="journey-heading">
      <h2 id="journey-title" tabindex="-1">Progress</h2>
      <button type="button" class="journey-close">Close</button>
    </header>
    <div class="journey-inner">
      <div class="journey-level">
        <div class="journey-level-row"><strong class="journey-level-name"></strong><span class="journey-level-total"></span></div>
        <progress class="journey-level-bar" aria-label="Experience toward the next level"></progress>
      </div>
      <section class="journey-review" aria-labelledby="journey-review-title" hidden>
        <h3 id="journey-review-title">Review</h3>
        <div class="journey-queues">
          <div class="journey-queue">
            <h4>Saved words</h4>
            <p class="journey-note"></p>
            <button type="button" class="journey-action"></button>
          </div>
        </div>
      </section>
      <details class="journey-record">
        <summary>Practice record</summary>
        <div class="journey-record-columns">
          <section aria-labelledby="journey-totals"><h3 id="journey-totals">Totals</h3><ul class="journey-totals-list"></ul></section>
          <section aria-labelledby="journey-skills"><h3 id="journey-skills">Independent answers by skill</h3><ul class="journey-skills-list"></ul></section>
          <section aria-labelledby="journey-today"><h3 id="journey-today">Today’s goals</h3><ul class="journey-today-list"></ul></section>
          <section aria-labelledby="journey-milestones"><h3 id="journey-milestones">Lifetime milestones</h3><ul class="journey-lifetime-list"></ul></section>
        </div>
      </details>
      <p class="journey-storage" hidden>Your progress is available for this visit. Your browser could not save it on this device.</p>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  const triggerLabel = element("span", "journey-trigger-label", "Progress");
  const triggerLevel = element("span", "journey-trigger-level");
  const icon = trigger.querySelector(".cs-tab-icon");
  if (icon) trigger.replaceChildren(icon, triggerLabel, triggerLevel);
  else trigger.replaceChildren(triggerLabel, triggerLevel);
  trigger.type = "button";
  trigger.setAttribute("aria-haspopup", "dialog");
  trigger.setAttribute("aria-controls", dialog.id);
  trigger.setAttribute("aria-expanded", "false");
  const announcement = element("span", "journey-visually-hidden");
  announcement.setAttribute("role", "status");
  document.body.append(announcement);

  let snapshot = window.NovelLearning.snapshot();
  let queue = null;
  let wordDueTimer;
  function recordRow(list, label) {
    const row = element("li");
    const status = element("span", "journey-status");
    row.append(element("span", "", label), status);
    list.append(row);
    return status;
  }
  const totals = Object.entries({xp:"XP earned", days:"Practice days", retained:"Recalled later"})
    .map(([key, label]) => ({key, count:recordRow(find(".journey-totals-list"), label)}));
  const goals = Object.entries({
    attempts:"Practice three different prompts", applications:"Apply a skill independently", retained:"Recall a prompt on a later day"
  }).map(([key, label]) => ({key, status:recordRow(find(".journey-today-list"), label)}));
  const skills = Object.entries({recall:"Recall", compare:"Distinguish", apply:"Apply"})
    .map(([key, label]) => ({key, count:recordRow(find(".journey-skills-list"), label)}));
  const lifetime = [
    ["First independent application", d => d.totals.applications > 0],
    ["First later-day recall", d => d.totals.retained > 0]
  ].map(([label, earned]) => ({earned, status:recordRow(find(".journey-lifetime-list"), label)}));

  const reviewStatus = find(".journey-queue .journey-note");
  const reviewButton = find(".journey-queue .journey-action");
  reviewButton.addEventListener("click", () => dismiss(() => {
    if (!standalone) window.dispatchEvent(new CustomEvent("ns-journey-action", {detail:{action:"word-review"}}));
    else if (window.Diction?.go) window.Diction.go("review");
    else location.assign(new URL("../#word-tools/review", location.href).href);
  }));

  function when(time) {
    const date = new Date(time);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    if (date.toDateString() === today.toDateString()) return "today at " + date.toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"});
    if (date.toDateString() === tomorrow.toDateString()) return "tomorrow";
    return date.toLocaleDateString(undefined,{month:"short",day:"numeric"});
  }
  function setStatus(node, done, pending) {
    node.textContent = done ? "Achieved" : pending;
    node.classList.toggle("journey-achieved", done);
  }
  function render() {
    const {level} = snapshot;
    triggerLevel.textContent = "Lv. " + level.number;
    trigger.setAttribute("aria-label", "Progress, level " + level.number);
    find(".journey-level-name").textContent = "Level " + level.number;
    find(".journey-level-total").textContent = (level.required - level.earned) + " XP to level " + (level.number + 1);
    find(".journey-level-bar").max = level.required;
    find(".journey-level-bar").value = level.earned;
    find(".journey-review").hidden = !queue;
    if (queue) {
      const notes = [queue.due.toLocaleString() + " due"];
      if (queue.nextDue > Date.now()) notes.push("Next due " + when(queue.nextDue));
      reviewStatus.textContent = notes.join(" · ");
      reviewButton.hidden = !queue.resumable && !queue.due;
      reviewButton.textContent = queue.resumable ? "Resume word review" : "Review words";
    }
    const sums = {xp:snapshot.xp, days:snapshot.totals.days, retained:snapshot.totals.retained};
    for (const {key, count} of totals) count.textContent = sums[key].toLocaleString();
    for (const {key, count} of skills) count.textContent = snapshot.skills[key].toLocaleString();
    for (const {key, status} of goals) {
      const target = snapshot.today.targets[key], count = Math.min(target, snapshot.today[key]);
      setStatus(status, count >= target, count + " of " + target);
    }
    for (const {earned, status} of lifetime) setStatus(status, earned(snapshot), "Not yet");
    find(".journey-storage").hidden = snapshot.storageAvailable;
    clearTimeout(wordDueTimer);
    const nextWord = queue?.nextDue;
    if (dialog.open && Number.isFinite(nextWord)) {
      const delay = Math.max(50, Math.min(2147483647, nextWord - Date.now() + 25));
      wordDueTimer = setTimeout(() => {
        if (standalone) refresh();
        else window.CombinedStudio?.refreshWordReview?.();
      }, delay);
    }
  }
  function refresh() {
    if (standalone && window.Diction?.reviewStatus) queue = window.Diction.reviewStatus();
    snapshot = window.NovelLearning.snapshot();
    render();
  }
  // A same-URL entry lets Back dismiss Progress without moving Word tools.
  let progressEntry = null, dismissing = false, afterDismiss = null, canonicalTraversal = null;
  const marker = "nsProgressBase";
  function openProgress(restore = false) {
    if (dialog.open || dismissing) return;
    if (!restore) {
      try { history.pushState({...history.state, [marker]:location.href}, "", location.href); }
      catch { /* The dialog also works when history writes are unavailable. */ }
    }
    const base = history.state?.[marker];
    progressEntry = base ? {base, url:location.href} : null;
    dialog.showModal();
    refresh();
    trigger.setAttribute("aria-expanded","true");
    find("#journey-title").focus({preventScroll:true});
    window.dispatchEvent(new Event("ns-progress-open"));
  }
  function finishDismissal(restoreFocus = true) {
    const focusedInside = dialog.contains(document.activeElement) || document.activeElement === document.body;
    progressEntry = null;
    afterDismiss = null;
    dismissing = false;
    clearTimeout(wordDueTimer);
    if (dialog.open) dialog.close();
    trigger.setAttribute("aria-expanded","false");
    if (restoreFocus && focusedInside) trigger.focus({preventScroll:true});
  }
  function dismiss(action = null) {
    if (dismissing) return;
    if (progressEntry && history.state?.[marker] === progressEntry.base) {
      afterDismiss = action;
      dismissing = true;
      try { history.back(); return; } catch { /* Fall back to direct dismissal. */ }
    }
    finishDismissal();
    action?.();
  }
  function replaceAddressIfOpen(hash) {
    if (!progressEntry || history.state?.[marker] !== progressEntry.base) return false;
    history.replaceState(history.state, "", hash);
    progressEntry.url = location.href;
    return true;
  }
  window.addEventListener("popstate", event => {
    if (history.state?.[marker]) {
      openProgress(true);
      return;
    }
    if (!progressEntry) return;
    const {base, url} = progressEntry;
    const backToWorkspace = location.href === base || location.href === url;
    const action = backToWorkspace ? afterDismiss : null;
    if (backToWorkspace) {
      // A Word tools page may have resolved its final address while
      // Progress was open. Put that address on the underlying entry as well.
      if (location.href !== url) {
        canonicalTraversal = {from:url, to:location.href};
        history.replaceState(history.state, "", url);
      }
      event.stopImmediatePropagation();
    }
    finishDismissal(backToWorkspace);
    action?.();
  }, true);
  window.addEventListener("hashchange", event => {
    const sameWorkspace = canonicalTraversal && event.oldURL === canonicalTraversal.from && event.newURL === canonicalTraversal.to;
    canonicalTraversal = null;
    if (sameWorkspace) { event.stopImmediatePropagation(); return; }
    if (dialog.open && !history.state?.[marker]) finishDismissal(false);
  }, true);
  trigger.addEventListener("click", () => openProgress());
  find(".journey-close").addEventListener("click", () => dismiss());
  dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener("close", () => {
    if (dialog.open) return;
    trigger.setAttribute("aria-expanded","false");
    if (progressEntry && !dismissing) dismiss();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dismiss();
  });
  window.addEventListener("ns-learning-progress", event => {
    const previous = snapshot;
    snapshot = event.detail;
    render();
    const gain = snapshot.xp - previous.xp;
    if (gain <= 0) return;
    announcement.textContent = snapshot.level.number > previous.level.number
      ? "Level " + snapshot.level.number + " reached."
      : snapshot.today.retained > previous.today.retained ? "Later-day recall recorded." : gain + " XP earned.";
    triggerLevel.dataset.gain = "+" + gain + " XP";
    triggerLevel.classList.remove("journey-gain");
    void triggerLevel.offsetWidth;
    triggerLevel.classList.add("journey-gain");
  });
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.NovelJourney = {
    open() { trigger.click(); },
    replaceAddressIfOpen,
    setReviewStatus(value) {
      queue = value;
      render();
    }
  };
  render();
  if (history.state?.[marker]) openProgress(true);
})();
