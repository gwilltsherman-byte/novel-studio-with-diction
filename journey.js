(() => {
  "use strict";

  if (!window.NovelLearning) return;
  let trigger = document.getElementById("journey-button");
  const standalone = !trigger && window.parent === window
    ? /\/(lessons|diction)(?:\/index\.html|\/)?$/.exec(location.pathname)?.[1]
    : null;
  if (!trigger && !standalone) return;

  function currentLesson() {
    if (standalone !== "lessons") return window.CombinedStudio?.currentLesson?.() ?? null;
    const reader = window.NovelReader;
    const current = reader?.current();
    return current ? {track:current.track, lesson:current.lesson.id, title:reader.lessonName(current.lesson)} : null;
  }
  function currentTrack() {
    return currentLesson()?.track ||
      (standalone === "diction" || /^#(?:word-tools|vocabulary|lessons\/vocabulary)(?:[/?]|$)/.test(location.hash) ? "vocabulary" : "fiction");
  }
  function appLink(track, action) {
    const target = new URL("../", location.href);
    const lesson = currentLesson();
    if (action) target.searchParams.set("activity", action === "lesson-review" ? "review" : action);
    const wordReview = standalone === "diction" && action === "review" && window.Diction?.reviewStatus?.();
    if (standalone === "diction" && (!action || wordReview?.due || wordReview?.nextDue)) {
      target.hash = "word-tools";
    } else {
      target.hash = "lessons/" + track + (lesson?.track === track ? "/" + lesson.lesson : "");
    }
    return target.href;
  }
  if (standalone) {
    const bar = document.createElement("div");
    bar.className = "journey-standalone-bar";
    const home = document.createElement("a");
    home.textContent = "Novel Studio";
    const updateLink = () => { home.href = appLink(currentTrack()); };
    updateLink();
    home.addEventListener("click", updateLink);
    window.addEventListener("ns-lesson-rendered", updateLink);
    window.addEventListener("hashchange", updateLink);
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
      <section class="journey-lesson" aria-labelledby="journey-lesson-title" hidden>
        <p class="journey-caption journey-context"></p>
        <h3 id="journey-lesson-title"></h3>
        <ul class="journey-lesson-marks" aria-label="Lesson milestones"></ul>
      </section>
      <div class="journey-review">
        <button type="button" class="journey-action journey-review-action"></button>
        <p class="journey-note" hidden></p>
      </div>
      <section class="journey-practice" aria-labelledby="journey-practice-title">
        <h3 id="journey-practice-title">Practice</h3>
        <div class="journey-actions">
          <button type="button" class="journey-action" data-track="fiction">Practice fiction</button>
          <button type="button" class="journey-action" data-track="vocabulary">Practice vocabulary</button>
          <button type="button" class="journey-action journey-apply"></button>
        </div>
      </section>
      <details class="journey-record">
        <summary>Practice record</summary>
        <div class="journey-record-columns">
          <section aria-labelledby="journey-courses">
            <h3 id="journey-courses">Course totals</h3>
            <p class="journey-totals"></p>
            <table aria-labelledby="journey-courses">
              <thead><tr><th scope="col">Course</th><th scope="col">XP</th><th scope="col">Recalled later</th></tr></thead>
              <tbody>
                <tr><th scope="row">Fiction</th><td class="journey-fiction-xp"></td><td class="journey-fiction-retained"></td></tr>
                <tr><th scope="row">Vocabulary</th><td class="journey-vocabulary-xp"></td><td class="journey-vocabulary-retained"></td></tr>
              </tbody>
            </table>
          </section>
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
  let scheduled = null;
  const names = {fiction:"Fiction", vocabulary:"Vocabulary"};
  function recordRow(list, label) {
    const row = element("li");
    const status = element("span", "journey-status");
    row.append(element("span", "", label), status);
    list.append(row);
    return status;
  }
  const marks = Object.entries({
    recalled:"Recall or distinguish independently",
    applied:"Apply the skill in your own example",
    retained:"Recall it independently on a later day"
  }).map(([key, label]) => ({key, status:recordRow(find(".journey-lesson-marks"), label)}));
  const goals = Object.entries({
    attempts:"Practice three different prompts", applications:"Apply a skill independently", retained:"Recall a prompt on a later day"
  }).map(([key, label]) => ({key, status:recordRow(find(".journey-today-list"), label)}));
  const skills = Object.entries({recall:"Recall", compare:"Distinguish", apply:"Apply"})
    .map(([key, label]) => ({key, count:recordRow(find(".journey-skills-list"), label)}));
  const lifetime = [
    ["First independent application", d => d.totals.applications > 0],
    ["First later-day recall", d => d.totals.retained > 0],
    ["Later-day recall in both courses", d => d.tracks.fiction.retained > 0 && d.tracks.vocabulary.retained > 0]
  ].map(([label, earned]) => ({earned, status:recordRow(find(".journey-lifetime-list"), label)}));

  function start(action, track) {
    dialog.close();
    if (!standalone) {
      window.dispatchEvent(new CustomEvent("ns-journey-action", {detail:{action, track}}));
    } else if (standalone === "lessons" && track === currentLesson()?.track && window.NovelStudy?.showActivity) {
      window.NovelStudy.showActivity(action === "lesson-review" ? "review" : action);
    } else {
      location.assign(appLink(track,action));
    }
  }
  for (const button of dialog.querySelectorAll("[data-track]")) {
    button.addEventListener("click", () => start("practice", button.dataset.track));
  }
  find(".journey-apply").addEventListener("click", () => start("apply", currentTrack()));
  find(".journey-review-action").addEventListener("click", () => start(currentLesson() ? "lesson-review" : "review", currentTrack()));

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
    const lesson = currentLesson();
    find(".journey-lesson").hidden = !lesson;
    if (lesson) {
      find(".journey-context").textContent = "Current " + names[lesson.track].toLowerCase() + " lesson";
      find("#journey-lesson-title").textContent = lesson.title;
      const achievements = snapshot.lessons?.[lesson.track]?.[lesson.lesson];
      for (const {key, status} of marks) setStatus(status, achievements?.[key] > 0, "Not yet");
    }
    const queue = lesson && !standalone ? scheduled?.lessons : scheduled;
    const reviewAction = find(".journey-review-action");
    if (lesson) {
      reviewAction.textContent = queue?.resumable ? "Resume lesson review" : "Review both courses";
    } else {
      reviewAction.textContent = queue?.due ? "Review due items" : "Review schedule";
    }
    const note = find(".journey-note");
    note.textContent = queue?.due ? queue.due + (queue.due === 1 ? " item due" : " items due")
      : queue?.nextDue > Date.now() ? "Next review " + when(queue.nextDue) : "";
    note.hidden = !note.textContent;
    find(".journey-apply").textContent = "Apply a " + currentTrack() + " skill";
    const days = snapshot.totals.days;
    find(".journey-totals").textContent = snapshot.xp.toLocaleString() + " XP across " + days.toLocaleString() + (days === 1 ? " practice day" : " practice days");
    for (const track of Object.keys(names)) {
      find(".journey-" + track + "-xp").textContent = snapshot.tracks[track].xp.toLocaleString();
      find(".journey-" + track + "-retained").textContent = snapshot.tracks[track].retained.toLocaleString();
    }
    for (const {key, count} of skills) count.textContent = snapshot.skills[key].toLocaleString();
    for (const {key, status} of goals) {
      const target = snapshot.today.targets[key], count = Math.min(target, snapshot.today[key]);
      setStatus(status, count >= target, count + " of " + target);
    }
    for (const {earned, status} of lifetime) setStatus(status, earned(snapshot), "Not yet");
    find(".journey-storage").hidden = snapshot.storageAvailable;
  }
  function refresh() {
    if (standalone === "diction" && window.Diction?.reviewStatus) scheduled = window.Diction.reviewStatus();
    snapshot = window.NovelLearning.snapshot();
    render();
  }
  trigger.addEventListener("click", () => {
    refresh();
    if (!dialog.open) dialog.showModal();
    trigger.setAttribute("aria-expanded","true");
    find("#journey-title").focus({preventScroll:true});
  });
  find(".journey-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => trigger.setAttribute("aria-expanded","false"));
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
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
  window.addEventListener("ns-lesson-rendered", render);
  window.addEventListener("hashchange", render);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  window.NovelJourney = {
    open() { trigger.click(); },
    refreshContext:render,
    setReviewStatus(value) { scheduled = value; render(); }
  };
  render();
})();
