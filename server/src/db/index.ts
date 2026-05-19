import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

// Initialize Database Connection
const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

export const db = new Database(path.join(dataDir, 'erp_billing.db'));
db.pragma('journal_mode = WAL');

console.log('✅ Connected to SQLite database');

// Export helper functions to mimic standard connection utilities if needed
export default {
  db,
  
  // Generic query runner
  query: (sql: string, params: any[] = []) => {
    try {
      const stmt = db.prepare(sql);
      // Determine if it's a select or mutation
      if (sql.trim().toUpperCase().startsWith('SELECT')) {
        return stmt.all(...params);
      } else {
        return stmt.run(...params);
      }
    } catch (error) {
      console.error('Database Query Error:', error);
      throw error;
    }
  },
  
  // Quick insert helper
  insert: (table: string, data: Record<string, any>) => {
    const keys = Object.keys(data);
    const placeholders = keys.map(k => `@${k}`).join(', ');
    const columns = keys.join(', ');
    
    const stmt = db.prepare(`INSERT INTO ${table} (${columns}) VALUES (${placeholders})`);
    const info = stmt.run(data);
    
    // Return inserted row if applicable
    if (info.lastInsertRowid) {
        // Find the primary key column name. usually ends in _id in our schema.
        return info; 
    }
    return info;
  }
};
