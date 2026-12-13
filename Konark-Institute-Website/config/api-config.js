// Generated/overridden by scripts/build-pages.js when KIST_API_BASE_URL is set.
// Leave blank to use same-origin Worker routing on the Pages domain.
window.KIST_API_BASE_URL =
  window.KIST_API_BASE_URL ||
  'https://kist-college-portal.malikhemanta297.workers.dev';
window.KIST_ALLOW_OFFLINE_DEMO = false; // Enable only in an isolated demo build.


/* KIST_GLOBAL_WORKER_FETCH_ROUTER */
(() => {
  if (window.__KIST_WORKER_FETCH_ROUTER_INSTALLED__) return;

  const workerBase = (window.KIST_API_BASE_URL || '').replace(/\/+$/, '');
  const originalFetch = window.fetch.bind(window);

  window.fetch = function(resource, options) {
    if (typeof resource === 'string' &&
        resource.startsWith('/api/')) {
      if (!workerBase) {
        return Promise.reject(
          new Error('KIST Worker API URL is not configured.')
        );
      }
      resource = workerBase + resource;
    }

    return originalFetch(resource, options);
  };

  window.__KIST_WORKER_FETCH_ROUTER_INSTALLED__ = true;
})();
