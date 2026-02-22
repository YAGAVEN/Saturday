import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import agentRouter from './routes/agent.js';

const app = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: 'http://localhost:5173', credentials: true }));
app.use(express.json());

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/agent', agentRouter);

// Health check
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// ── Global error handler ────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`🚀 Calendar Agent server running on http://localhost:${PORT}`);
});
