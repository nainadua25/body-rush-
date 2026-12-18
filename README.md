# Body Rush: Christmas Edition

A browser endless-runner. An elf runs down a snowy village road at night: dodge snowmen, jump snow drifts, duck under garlands, and collect gifts, stars, magnets and snow-globe shields. Play with the keyboard, swipes, the on-screen pad, or your **webcam** (lean, jump, crouch, raise both hands).

## Play locally

No build step. Any static file server works:

```bash
# from this folder
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` by double-click also works for keyboard play. The camera needs `https://` or `http://localhost`, so use the server above (or GitHub Pages) for camera mode.

## Publish on GitHub Pages

1. Create a new repository on GitHub (for example `body-rush`) and push this folder's contents to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Body Rush: Christmas Edition"
   git branch -M main
   git remote add origin https://github.com/<your-username>/body-rush.git
   git push -u origin main
   ```
2. On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**, Branch `main`, folder `/ (root)`, Save.
3. After a minute the game is live at `https://<your-username>.github.io/body-rush/`.

GitHub Pages serves over HTTPS, so **camera mode works there** (the browser will ask for permission).

## Project structure

```
index.html            Page markup (menu, pause and results screens, control pad)
css/style.css         All styles
js/game.js            All game logic: rendering, input, audio, camera tracking, leaderboard
assets/sprites/       Place BodyRush_elf_run_sheet.webp here (see docs/)
docs/REPLACING_THE_PLAYER.md   How to swap the drawn elf for the 8-frame sprite sheet
legacy/               The original single-file version, unchanged
.nojekyll             Tells GitHub Pages to serve files as-is
```

All paths are relative, so the game works from any repository name or sub-folder.

## Dependencies

Nothing to install. Three things load from the internet at runtime:

| What | From | Needed for |
|---|---|---|
| Fonts: Mountains of Christmas, Nunito | fonts.googleapis.com | Look only. Falls back to system fonts offline |
| MediaPipe Tasks Vision 0.10.14 | cdn.jsdelivr.net | Camera mode only |
| Pose Landmarker Lite model | storage.googleapis.com | Camera mode only |

Keyboard, swipe and pad play work fully offline. Music and sound effects are generated in the browser (Web Audio). The leaderboard and settings are saved in the browser's localStorage.

## Controls

Arrows or A/D move · Up/W/Space jump · Down/S duck · B or Shift boost · P or Esc pause · M music. Camera: lean to switch lanes, jump, crouch, raise both hands to boost.
