/** Over its limit, overloaded or too slow: worth trying again soon. */
const isBusy = (err) => [429, 503, 504].includes(err.status) || err.name === 'AbortError';

/** Answer for a failed AI call: busy or a plain failure, never the provider's raw error. */
function aiFailure(res, err, message) {
  console.error('AI error:', err.message);
  if (isBusy(err)) return res.status(err.status === 429 ? 429 : 503).json({ error: 'AI is busy right now. Try again in a minute.' });
  res.status(502).json({ error: message });
}

module.exports = { aiFailure };
