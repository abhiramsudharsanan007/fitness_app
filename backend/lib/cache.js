// Small in-memory cache with a size cap (oldest entry leaves first), so the
// same photo, description or lookup never costs tokens or a request twice.
function makeCache(max) {
  const m = new Map();
  return {
    get: (k) => m.get(k),
    set: (k, v) => {
      m.set(k, v);
      if (m.size > max) m.delete(m.keys().next().value);
    },
  };
}

module.exports = { makeCache };
