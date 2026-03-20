import * as SQLite from 'expo-sqlite';
import { SecurityService } from './SecurityService';

export interface CachedPage {
  name: string;
  content: string;
  lastModified: number;
  size: number;
  isOffline?: boolean; // Kennzeichen, ob die Daten aus dem Cache kommen
}

const DB_NAME = 'silverbullet_cache.db';

export const DatabaseService = {
  db: null as SQLite.SQLiteDatabase | null,
  encryptionKey: null as string | null,

  async init() {
    if (this.db) return;
    this.db = await SQLite.openDatabaseAsync(DB_NAME);
    
    // Lazy-load the encryption key from SecureStore
    if (!this.encryptionKey) {
      this.encryptionKey = await SecurityService.getDatabaseKey();
    }

    await this.db.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS pages (
        name TEXT PRIMARY KEY NOT NULL,
        content TEXT,
        lastModified INTEGER,
        size INTEGER
      );
    `);
  },

  async savePage(page: CachedPage) {
    await this.init();
    
    // Encrypt content before saving
    const encryptedContent = await SecurityService.cryptContent(page.content, this.encryptionKey!);

    await this.db!.runAsync(
      'INSERT OR REPLACE INTO pages (name, content, lastModified, size) VALUES (?, ?, ?, ?);',
      [page.name, encryptedContent, page.lastModified, page.size]
    );
  },

  async savePageMeta(name: string, lastModified: number, size: number) {
    await this.init();
    // Nutzt UPDATE um Content nicht zu überschreiben falls bereits vorhanden
    await this.db!.runAsync(
      'INSERT INTO pages (name, lastModified, size) VALUES (?, ?, ?) ON CONFLICT(name) DO UPDATE SET lastModified=excluded.lastModified, size=excluded.size;',
      [name, lastModified, size]
    );
  },

  async getPage(name: string): Promise<CachedPage | null> {
    await this.init();
    const result = await this.db!.getFirstAsync<CachedPage>(
      'SELECT * FROM pages WHERE name = ?;',
      [name]
    );

    if (result && result.content) {
      // Decrypt content after reading
      try {
        result.content = await SecurityService.decryptContent(result.content, this.encryptionKey!);
      } catch (e) {
        console.warn('Decryption failed for page:', name, 'likely unencrypted data or wrong key.');
        // Fallback: If decryption fails (e.g. data was not encrypted yet), return raw (or empty)
      }
    }
    return result;
  },

  async getAllPages(): Promise<Omit<CachedPage, 'content'>[]> {
    await this.init();
    const results = await this.db!.getAllAsync<Omit<CachedPage, 'content'>>(
      'SELECT name, lastModified, size FROM pages ORDER BY name ASC;'
    );
    return results;
  },

  async searchCachedPages(query: string): Promise<Omit<CachedPage, 'content'>[]> {
    await this.init();
    // Since content is encrypted, we cannot easily use SQLite LIKE for full-text search on encrypted data.
    // For now, we search by name and fallback to server-side search for content.
    const lowerQuery = `%${query.toLowerCase()}%`;
    const results = await this.db!.getAllAsync<Omit<CachedPage, 'content'>>(
      'SELECT name, lastModified, size FROM pages WHERE LOWER(name) LIKE ? ORDER BY name ASC LIMIT 50;',
      [lowerQuery]
    );
    return results;
  },

  async clearCache() {
    await this.init();
    await this.db!.runAsync('DELETE FROM pages;');
  }
};
