/** Answer for a failed AI call: busy (429) or a plain failure, never the provider's raw error. */
function aiFailure(res, err, message) {
  console.error('AI error:', err.message);
  if (err.status === 429) return res.status(429).json({ error: 'AI is busy right now. Try again in a minute.' });
  res.status(502).json({ error: message });
}

module.exports = { aiFailure };
