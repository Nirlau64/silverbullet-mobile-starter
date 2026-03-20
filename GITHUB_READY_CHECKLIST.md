# GitHub-Ready Checklist

Before you push this project to a public GitHub repository, please perform the following manual adjustments to ensure everything works correctly and no private data is accidentally shared.

## 1. App Configuration (`utils/AppConfig.ts`)
Update the `AppConfig.ts` with your specific details:
- [ ] `WIKI_URL`: Set this to your public or local SilverBullet URL.
- [ ] `AUTH_TOKEN`: If your wiki requires a Bearer token, add it here.
- [ ] `CLOUDFLARE_ACCESS`: If using Cloudflare Zero Trust, add your Client ID and Secret.
- [ ] `USE_BIOMETRICS`: Decide if you want to enable Fingerprint/FaceID lock (default is `false`).
- [ ] `APP_TITLE` & `APP_SUBTITLE`: Customize the branding of your app.

## 2. Expo & Android/iOS Identity (`app.json`)
- [ ] `slug`: Change to a unique slug for your Expo account.
- [ ] `package`: Update `com.yourname.silverbullet` to your own unique Android package name.
- [ ] `projectId`: Replace `DEINE_EXPO_PROJECT_ID` with your actual project ID from the [Expo Dashboard](https://expo.dev/projects).
- [ ] `name`: You can change the display name of the app on the home screen.

## 3. Icons & Assets (`assets/`)
- [ ] Replace `icon.png`, `splash-icon.png`, and the adaptive icons in `assets/` with your own designs to make the app unique.

## 4. Local API Proxy (`local-api.js`)
- [ ] If you use the local proxy, update `WIKI_DIR` to the path where your SilverBullet files are stored on your computer.

## 5. Environment Variables (Optional)
While this version uses `AppConfig.ts` for simplicity, consider moving sensitive tokens to a `.env` file and using `react-native-dotenv` if you want to be even more secure.

## 6. Testing
- [ ] Run `npx expo start` and verify that the app connects to your wiki and the English UI looks correct.
- [ ] Test the "Offline Sync" to ensure your SQLite database is working.

---

**Security Reminder:** Never commit your actual `AUTH_TOKEN` or `CLIENT_SECRET` to GitHub! You might want to add `utils/AppConfig.ts` to your `.gitignore` and provide a `AppConfig.example.ts` instead.
