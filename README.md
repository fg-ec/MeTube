# MyTube — Personal YouTube PWA

A mobile-first web app shell for discovering YouTube videos, playing them through YouTube's official embedded player, and keeping a personal saved-video list/history.

## Important limitations

- This app does **not** remove, hide, or bypass YouTube advertisements. Ads may appear in the official YouTube player. YouTube Premium is the supported way to get ad-free playback.
- The YouTube Data API does not expose the exact personalised Home feed or recommendation algorithm used by the YouTube app. MyTube builds a useful alternative from your imported subscriptions, their latest public uploads, and your saved/watch interests, with popular videos as a fallback.
- YouTube subscriptions require a separate Google OAuth authorisation using the `youtube.readonly` scope. This is in addition to Firebase Google sign-in. The app checks that both Google identities use the same email address.
- Google OAuth access tokens are held in memory only and are not saved in local storage. After a full page refresh, your imported subscription list remains saved in Firebase and the feed can still load from public channel uploads; reconnect YouTube when you want to re-import or refresh your subscriptions.
- GitHub Pages is static hosting. Firebase provides Google sign-in and cloud storage.
- Do not commit service-account credentials or private server keys. The browser API keys below are public client configuration; restrict the YouTube API key by HTTP referrer and API.

## 1. Create Firebase project

1. Open https://console.firebase.google.com/ and create a project.
2. Add a Web App and copy its Firebase configuration.
3. Enable **Authentication → Sign-in method → Google**.
4. In Authentication → Settings → Authorized domains, add your GitHub Pages domain, e.g. `YOURNAME.github.io`.
5. Create a **Cloud Firestore** database.
6. Publish these Firestore rules (the app stores each user's library in their own private document):

```text
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/private/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

7. Paste the Firebase web config values into `firebaseConfig` in `app.js`, replacing all `YOUR_...` placeholders.

## 2. Enable YouTube search, popular videos and subscription import

1. Open https://console.cloud.google.com/ and select the same Google Cloud project used for the YouTube Data API.
2. Enable **YouTube Data API v3**.
3. Create an API key. Restrict it to YouTube Data API v3 and HTTP referrers for your deployed site (and localhost while testing). Paste it into `YOUTUBE_API_KEY` in `app.js`.
4. In **Google Auth Platform / OAuth consent screen**, configure the app. While in Testing mode, add your Google account as a test user. Request the `.../auth/youtube.readonly` scope (the app also requests `userinfo.email` to verify the selected account).
5. Create an **OAuth client ID → Web application**. Add your deployed site origin under **Authorised JavaScript origins**, for example `https://YOURNAME.github.io`. Add `http://localhost:8000` if testing locally.
6. Paste the OAuth client ID into `GOOGLE_OAUTH_CLIENT_ID` in `app.js`.
7. Deploy the updated app. Sign in using Firebase, then tap **Connect YouTube** and approve read-only access. Use the same Google account for both sign-in steps.

The OAuth scope is read-only: MyTube can list your subscriptions and access public channel uploads; it cannot modify your YouTube account. The app uses `subscriptions.list` to import channels and `channels.list` to find each channel's uploads playlist. YouTube API quotas apply. Search requests can consume substantially more quota than basic list requests.

## 3. Deploy to GitHub Pages

1. Create a new GitHub repository, for example `mytube`.
2. In PowerShell, clone it:
   `git clone git@github.com:YOUR_GITHUB_USERNAME/mytube.git`
3. Copy the contents of this project folder into the cloned repository.
4. Commit and push:
   `git add .`
   `git commit -m "Add MyTube PWA"`
   `git push`
5. On GitHub, open **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, then Save.
6. Open the published HTTPS URL after deployment.

If you use a GitHub SSH alias, use that alias in the clone URL, e.g. `git@YOUR_SSH_ALIAS:YOUR_GITHUB_USERNAME/mytube.git`.

## 4. Install on mobile

**iPhone:** Open the HTTPS site in Safari → Share → Add to Home Screen → Add.

**Android:** Open the HTTPS site in Chrome → menu ⋮ → Install app / Add to Home screen.

The service worker caches the app shell for faster loading. Video search, account login, cloud sync and YouTube playback need an internet connection.

## 5. Update the app

Make your edits in the cloned repository folder and double-click `sync.bat`. It stages changes, asks for a commit description, commits and pushes to GitHub. GitHub Pages then publishes the update.

## Files

- `index.html` — app structure
- `style.css` — responsive design and themes
- `app.js` — YouTube API, playback, Firebase auth and library
- `manifest.json` — installable PWA metadata
- `sw.js` — service worker and app-shell cache
- `icons/` — app icons
- `sync.bat` — Windows Git sync helper

## Current starter features

- Responsive mobile/desktop layout
- Dark/light theme toggle
- Popular videos and search
- YouTube embedded playback
- Save/remove videos
- Recently watched history
- Google sign-in and per-user cloud library
- PWA manifest, icons and service worker
