# MyTube — Personal YouTube PWA

A mobile-first web app shell for discovering YouTube videos, playing them through YouTube's official embedded player, and keeping a personal saved-video list/history.

## Important limitations

- This app does **not** remove, hide, or bypass YouTube advertisements. Ads may appear in the official YouTube player. YouTube Premium is the supported way to get ad-free playback.
- The YouTube Data API does not expose the exact personalised Home feed or recommendation algorithm used by the YouTube app. MyTube builds a useful alternative from your imported subscriptions, their latest public uploads, and your saved/watch interests, with popular videos as a fallback.
- YouTube subscriptions require a separate Google OAuth authorisation using the `youtube.readonly` scope. This is in addition to Firebase Google sign-in. The app checks that both Google identities use the same email address.
- Google OAuth access tokens are held in memory only and are not saved in local storage. After a full page refresh, your imported subscription list remains saved in Firebase and the feed can still load from public channel uploads; reconnect YouTube when you want to re-import or refresh your subscriptions.
- GitHub Pages is static hosting. Firebase provides Google sign-in and cloud storage.
- Do not commit service-account credentials or private server keys. The browser API keys below are public client configuration; restrict the YouTube API key by HTTP referrer and API.

## Install on mobile

**iPhone:** Open the HTTPS site in Safari → Share → Add to Home Screen → Add.

**Android:** Open the HTTPS site in Chrome → menu ⋮ → Install app / Add to Home screen.

The service worker caches the app shell for faster loading. Video search, account login, cloud sync and YouTube playback need an internet connection.
