# SilverBullet Mobile Starter Kit (Unofficial) 🚀

> [!WARNING]
> **Status: Unofficial & Maintenance-Free.** This project was built for personal use and is shared "as-is" for the community. I do **not** plan to provide updates, bug fixes, or support. Feel free to fork it and make it your own!

This is a native mobile client template for [SilverBullet Wiki](https://silverbullet.md), built with **React Native and Expo**. 

### ⚡ Why this exists
While SilverBullet has a great PWA, I wanted a native feel with hardware-level security. This app was heavily assisted by AI ("Vibecoded") to get features up and running quickly. The code is pragmatic and functional, but not necessarily following "industry best practices."

### ✨ Key Features
- **Enhanced Security:** Biometric lock (FaceID/Fingerprint) tied to hardware authentication.
- **Encrypted Local Cache:** SQLite database with XOR-based content encryption.
- **Native Sharing:** Send text or URLs from any app directly to your SilverBullet Inbox.
- **Asset Upload:** Upload photos and files directly from your device.
- **Cloudflare Support:** Integrated headers for Cloudflare Zero Trust.

### 🛠 Tech Stack
- **Framework:** Expo (React Native)
- **Storage:** SQLite (expo-sqlite)
- **Security:** expo-secure-store & expo-crypto
- **API:** Axios (communicates with SilverBullet's `.fs`, `.shell`, and `.runtime` endpoints)

### 🚀 Getting Started (For Developers)
1. **Clone & Install**
   ```bash
   git clone https://github.com/your-username/silverbullet-mobile-starter.git
   cd silverbullet-mobile-starter
   npm install
   ```
2. **Configure**
   Edit `utils/AppConfig.ts` with your URL and tokens.
3. **Run**
   ```bash
   npx expo start
   ```

### 📜 License & Contribution
This project is licensed under the **MIT License**. 
**I will not accept Pull Requests or issues.** If you want to improve the app, please **fork the repository** and start your own community-driven version!

---
*Built with ❤️ and a lot of AI assistance.*
