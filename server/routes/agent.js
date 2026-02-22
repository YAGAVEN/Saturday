import express from 'express';
import { runAgent } from '../services/agentService.js';

const router = express.Router();

/**
 * POST /api/agent
 * Body: { message: string, history?: Array }
 * Returns: { reply: string, history: Array }
 */
router.post('/', async (req, res, next) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Field "message" is required and must be a non-empty string.' });
    }

    const { reply, history: updatedHistory } = await runAgent(message.trim(), history);
    res.json({ reply, history: updatedHistory });
  } catch (err) {
    next(err);
  }
});

export default router;
