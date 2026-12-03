(() => {
  'use strict';
  if (window.parent === window) return;
  let hub;
  try { hub = window.parent.CombinedStudio; } catch { return; }
  if (!hub?.register) return;
  const D = window.Diction;
  let pending = false, visits = 0;

  function reportReviews() {
    if (pending || !hub.updateDictionReview) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      hub.updateDictionReview(D.reviewStatus());
    });
  }
  // Refresh a visible notebook list only. Other screens may contain unsaved editing fields.
  function refreshNotebook() {
    if (D.view !== 'notebook' || !D.root.querySelector('#lx-notes')) return;
    const term = D.root.querySelector('#lx-search')?.value;
    D.notebook();
    const search = D.root.querySelector('#lx-search');
    if (search && term) { search.value = term; search.dispatchEvent(new Event('input')); }
  }
  function saveSense(word, sense, personal = false) {
    if (typeof word !== 'string' || !word.trim() || typeof sense?.definition !== 'string' || !sense.definition.trim()) return false;
    const entry = personal ? {definition: sense.definition.trim().slice(0, 600), source: 'Writer’s own meaning', pos: ''}
      : {definition: sense.definition, pos: String(sense.pos || ''), source: String(sense.source || '')};
    D.saveDictionarySense(word.trim().slice(0, 180), entry, '', personal === true);
    refreshNotebook();
    D.refreshQuickLookup?.();
    return true;
  }

  D.onReviewChange = reportReviews;
  D.initialRoute = () => hub.initialWordRoute?.();
  D.onRouteChange = (route,replace) => hub.wordRouteChanged?.(route,replace);
  hub.register('diction', {
    openRoute:D.openRoute,
    async focusEntry() {
      const options = D.options, visit = visits;
      if (D.view !== 'dictionary' || !options?.word) return;
      await D.loadDictionaryEditions();
      if (visit === visits && D.view === 'dictionary' && D.options === options) {
        const heading = D.root.querySelector('.dict-entry-head h1');
        heading?.focus({preventScroll:true});
        heading?.scrollIntoView({block:'nearest'});
      }
    },
    openContext(request) {
      const word = typeof request?.word === 'string' ? request.word.trim().slice(0, 180) : '';
      if (!word) return;
      D.closeQuickLookup?.();
      D.go('dictionary', {word, query:word});
    },
    openReview() { D.closeQuickLookup?.(); D.go('review'); },
    async define(term) {
      await D.loadDictionaryEditions();
      return D.defineWord(term);
    },
    saveSense,
    reviewStatus:D.reviewStatus,
    onVisible:reportReviews,
    onHidden() { visits++; D.closeQuickLookup?.(); }
  });
  reportReviews();
})();
