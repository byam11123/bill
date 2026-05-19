import express from 'express';
import cors from 'cors';
import { projectsRouter } from './routes/projects';
import { ipcsRouter } from './routes/ipcs';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// API Routes Architecture
app.use('/api/projects', projectsRouter);
app.use('/api/projects/:id/ipcs', ipcsRouter);

// IPC base router (for endpoints that don't need project_id in url)
app.use('/api/ipcs', ipcsRouter);


// Basic health check to confirm server is up
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '2.0.0-ERP' });
});

app.listen(PORT, () => {
    console.log(`🚀 ERP Postgres/SQLite Architecture Layer Active!`);
    console.log(`⚙️ Server running on http://localhost:${PORT}`);
});
