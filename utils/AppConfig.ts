export const AppConfig = {
  /**
   * The base URL of your SilverBullet wiki.
   * Example: 'https://wiki.example.com' or 'http://192.168.1.100:3000'
   */
  WIKI_URL: 'https://your-wiki-url.com',

  /**
   * Authentication token for SilverBullet (Bearer token).
   * If your wiki does not require authentication, leave this empty.
   */
  AUTH_TOKEN: 'YOUR_SECRET_TOKEN',

  /**
   * Cloudflare Access Support.
   * If you use Cloudflare Zero Trust, enter your Client ID and Secret here.
   * If not, leave these fields empty.
   */
  CLOUDFLARE_ACCESS: {
    CLIENT_ID: '', // Example: 'xxxx.access'
    CLIENT_SECRET: '', // Example: 'yyyy'
  },

  /**
   * Security: Biometrics (Fingerprint / FaceID)
   * If true, the app will be locked at startup and must be unlocked.
   */
  USE_BIOMETRICS: false,

  /**
   * App Branding
   */
  APP_TITLE: 'SilverBullet Mobile',
  APP_SUBTITLE: 'Your personal knowledge base',

  /**
   * Sync Settings
   */
  SYNC_MODE: 'true', // 'true' enables the X-Sync-Mode header
};

export default AppConfig;
