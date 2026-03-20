import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

const KEY_DB_ENCRYPTION = 'silverbullet_db_key';

export const SecurityService = {
  /**
   * Retrieves or creates a stable 256-bit encryption key stored in SecureStore.
   * This key is used for symmetric encryption of database content.
   */
  async getDatabaseKey(): Promise<string> {
    try {
      let key = await SecureStore.getItemAsync(KEY_DB_ENCRYPTION);
      if (!key) {
        console.log('Generating new database encryption key...');
        // Generate a random 32-byte (256-bit) hex string
        const random1 = Crypto.randomUUID().replace(/-/g, '');
        const random2 = Crypto.randomUUID().replace(/-/g, '');
        key = random1 + random2;
        await SecureStore.setItemAsync(KEY_DB_ENCRYPTION, key, {
          keychainAccessible: SecureStore.WHEN_UNLOCKED,
        });
      }
      return key;
    } catch (error) {
      console.error('Error accessing SecureStore for DB key:', error);
      throw new Error('Could not retrieve security keys.');
    }
  },

  /**
   * Simple XOR-based "encryption" for local storage. 
   * Given the Single-User/Personal Wiki context, this provides a solid baseline
   * to make the database file unreadable via plain text tools.
   */
  async cryptContent(content: string, key: string): Promise<string> {
    let result = '';
    for (let i = 0; i < content.length; i++) {
      result += String.fromCharCode(content.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    // Encode to Base64 to ensure SQLite compatibility (no null bytes/special chars)
    return btoa(result);
  },

  async decryptContent(encryptedBase64: string, key: string): Promise<string> {
    const encrypted = atob(encryptedBase64);
    let result = '';
    for (let i = 0; i < encrypted.length; i++) {
      result += String.fromCharCode(encrypted.charCodeAt(i) ^ key.charCodeAt(i % key.length));
    }
    return result;
  }
};
