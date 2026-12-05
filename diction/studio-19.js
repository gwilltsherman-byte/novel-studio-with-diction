(() => {
  'use strict';
  if (window.parent === window) return;
  let hub;
  try { hub = window.parent.CombinedStudio; } catch { return; }
  if (!hub?.register) return;
  const D = window.Diction;
  let pending = false;

  function reportReviews() {
    if (pending || !hub.updateDictionReview) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      hub.updateDictionReview(D.reviewStatus());
    });
  }

  D.onReviewChange = reportReviews;
  D.initialRoute = () => hub.initialWordRoute?.();
  D.onRouteChange = (route,replace) => hub.wordRouteChanged?.(route,replace);
  hub.register('diction', {
    openRoute:D.openRoute,
    openContext(request) {
      const word = typeof request?.word === 'string' ? request.word.trim().slice(0, 180) : '';
      if (!word) return;
      D.closeQuickLookup?.();
      D.go('dictionary', {word, query:word});
    },
    openReview() { D.closeQuickLookup?.(); D.go('review'); },
    reviewStatus:D.reviewStatus,
    onVisible:reportReviews
  });
  reportReviews();
})();
