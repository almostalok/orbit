import { OrbitDatabase } from './db.js';
import { seedSampleDataset } from './seed.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3001);
const db = new OrbitDatabase(process.env.ORBIT_DB_PATH || './orbit.db');
seedSampleDataset(db);

const app = createApp(db);

app.listen(PORT, () => {
  console.log(`Orbit API server listening on http://localhost:${PORT}`);
});
