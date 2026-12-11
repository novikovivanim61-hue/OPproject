import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { HealthResponse } from '@monopoly/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 5000;

app.use(express.json());

app.get('/api/health', (_req, res) => {
  const payload: HealthResponse = {
    status: 'ok',
    game: 'Monopoly Online',
    timestamp: Date.now(),
  };
  res.json(payload);
});

const clientDistPath = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientDistPath));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
