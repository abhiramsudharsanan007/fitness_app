// The built-in exercise library (no external API).
const express = require('express');

const { authenticateToken } = require('../lib/auth');
const exercises = require('../lib/exercises');

const router = express.Router();

router.get('/exercises', authenticateToken, (req, res) => {
  const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 60) : '';
  const muscle = typeof req.query.muscle === 'string' ? req.query.muscle.slice(0, 40) : '';
  if (!name.trim() && !muscle.trim()) return res.status(400).json({ error: 'name or muscle is required' });
  res.json(name.trim() ? exercises.searchByName(name) : exercises.byMuscle(muscle));
});

module.exports = router;
