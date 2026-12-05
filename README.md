# GROOVE: Analog Audio

A music app with a warm, vintage record-shop feel, built with React Native and Expo.
Browse real songs from Jamendo, spin them on a vinyl-style player, add your own songs, and build playlists.

**Course:** CC 316 – Applications Development and Emerging Technologies (CTU, BSIT)

---

## Features

- **Crate Digging:** search real songs from Jamendo, tap a genre chip (Jazz, Pop, Rock, Electronic, Hip Hop, Lofi, Classical, Ambient, Lounge), and see a greeting with your display name
- **Player:** mini-player, full-screen spinning vinyl player, seek bar, shuffle, repeat, Up Next queue, and heart and plus buttons
- **Tape Deck:** add your own songs from your phone, edit or delete them, and create and manage playlists
- **Radio:** themed stations
- **Mixtapes:** curated cassette-style mixtapes
- **Settings:** set your display name and clear your saved data
- No account needed. Everything is saved on your device.

## Tech stack

- Expo SDK 58 with Expo Router (tabs)
- React Native and TypeScript
- Zustand (shared player state)
- expo-audio (playback)
- AsyncStorage (saved songs, playlists and display name)
- expo-document-picker (pick songs from your phone)
- Jamendo API v3.0 (music)
- Fonts: Playfair Display, Inter, Space Mono

---

## Before you start

Install these on your computer first:

1. **Node.js** (the LTS version): https://nodejs.org
2. **Git**: https://git-scm.com
3. **VS Code** (recommended): https://code.visualstudio.com

On your phone, install the **Expo Go** app from the Play Store or App Store.

---

## Setup

### 1. Get the code

Open a terminal in the folder where you keep your projects and run:

```bash
git clone https://github.com/ela-alexis/groove-analog-audio.git
cd groove-analog-audio
```

You need to be added as a collaborator on the repository first. Ask the owner (ela-alexis) and accept the invitation email.

### 2. Install the packages

```bash
npm install
```

This takes a minute or two.

### 3. Add your Jamendo key (important)

The app needs a Jamendo client ID to load music. The key is **not** stored in this repository, so you must create it yourself.

1. In the project root (the same folder as `package.json`), create a new file named exactly `.env.local`
2. Put this one line inside it:

```
EXPO_PUBLIC_JAMENDO_CLIENT_ID=309694f4   ---> REAL ID 
```

3. Replace `your_client_id_here` with the real ID. Ask the project owner for it, or create your own free one at https://devportal.jamendo.com

Do not commit this file. It is already listed in `.gitignore`.

### 4. Start the app

```bash
npx expo start
```

Then:

1. Open **Expo Go** on your phone.
2. Scan the QR code shown in the terminal (Android: use the scanner inside Expo Go; iPhone: use the Camera app).
3. Your phone and computer must be on the **same Wi-Fi**.

---

## Troubleshooting

| Problem | Try this |
| --- | --- |
| Search shows no songs | Check that `.env.local` exists, has the right name and key, then restart with `npx expo start -c` |
| Changes to `.env.local` don't show up | Stop the app (`Ctrl + C`) and run `npx expo start -c` |
| Phone can't connect | Use the same Wi-Fi, or run `npx expo start --tunnel` |
| Red error screen after pulling new code | Run `npm install`, then `npx expo start -c` |
| `git push` asks you to sign in | Sign in with your own GitHub account in the browser window |

Note: Expo Go can't keep music playing when the app is in the background. That would need a built version of the app.

---

## Project structure

```
src/
  app/
    _layout.tsx     Tabs, mini-player and full-screen player
    index.tsx       Crate Digging (search and genre chips)
    tape-deck.tsx   My songs and playlists
    radio.tsx       Radio stations
    mixtapes.tsx    Curated mixtapes
    settings.tsx    Display name and data
  store/
    player.ts       Player state, songs, playlists and Jamendo search
```

---

## Working together (Git basics)

Always get the latest code before you start working:

```bash
git pull
```

Work on your own branch so you don't overwrite each other:

```bash
git checkout -b your-name/what-you-are-doing
```

Save and upload your work:

```bash
git add .
git commit -m "Short description of what you changed"
git push -u origin your-name/what-you-are-doing
```

Then open the repository on GitHub and click **Compare & pull request**. Another teammate can look it over before it is merged into `main`.

Tips:
- Make small commits with clear messages.
- Tell the group before changing `src/store/player.ts` or `src/app/_layout.tsx`, since many screens depend on them.
- Never commit `.env.local` or passwords.

---

## Credits

- Music provided by [Jamendo](https://www.jamendo.com)
- Built by the GROOVE team for CC 316