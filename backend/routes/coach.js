// The AI coach: a chat that knows the user's numbers, and a weekly review.
// Prompts are built on the server (lib/prompts.js) from a validated summary.
const express = require('express');

const ai = require('../lib/ai');
const { authenticateToken } = require('../lib/auth');
const { aiLimit } = require('../lib/limits');
const { coachPrompt, weeklyReviewPrompt, cleanReply } = require('../lib/prompts');
const { coachChat, weeklyReview, validate } = require('../lib/schemas');
const { aiFailure } = require('./errors');

const router = express.Router();

router.post('/coach/chat', authenticateToken, validate(coachChat), aiLimit('coach'), async (req, res) => {
  const { image } = req.body;
  try {
    const text = await ai.generate({
      prompt: coachPrompt({ ...req.body, hasImage: Boolean(image) }),
      imageB64: image?.data ?? null,
      imageMime: image?.mime,
      temperature: 0.6,
      maxTokens: image ? 600 : 500,
    });
    res.json({ reply: cleanReply(text) });
  } catch (err) {
    aiFailure(res, err, "The coach couldn't answer. Try again.");
  }
});

router.post('/insights/weekly-review', authenticateToken, validate(weeklyReview), aiLimit('review'), async (req, res) => {
  try {
    const text = await ai.generate({ prompt: weeklyReviewPrompt(req.body), temperature: 0.5, maxTokens: 320 });
    res.json({ text: cleanReply(text, 1200) });
  } catch (err) {
    aiFailure(res, err, "Couldn't write the review. Try again.");
  }
});

module.exports = router;
