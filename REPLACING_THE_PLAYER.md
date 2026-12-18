# Replacing the drawn elf with the sprite sheet

This guide explains the change. It has **not** been applied to the game yet.

## Where the player is drawn now

The player is drawn entirely with canvas shapes, no image files.

| What | File and lines |
|---|---|
| Player drawing function `drawPlayer(tm)` | `js/game.js`, lines 527–582 |
| Where it is called, depth-sorted with obstacles and scenery | `js/game.js`, line 677, inside `render()` (starts line 659) |
| Player position constants `PZ=0.88`, `PS=PZ*PZ` | `js/game.js`, line 3 |

Inside `drawPlayer`:

| Lines | What it draws | Keep or replace |
|---|---|---|
| 528–530 | Works out position `x, y`, scale `u`, jump height `jy`, duck, hit-blink | **Keep** |
| 531 | Ground shadow | **Keep** |
| 532 | Magnet ring on the ground | **Keep** |
| 533–534 | Moves to the player position, fades while blinking | **Keep** |
| 535–537 | Duck squash factor, run phase, boost glow ring | **Keep** |
| 538 | Lean into lane changes | **Keep** |
| 539–577 | The elf body: scarf, legs, shoes, coat, arms, head, ears, hat (its own `ctx.save()` … `ctx.restore()`) | **Replace with one sprite draw** |
| 578–581 | Shield bubble, then restore | **Keep** |

The drawn elf is about `u * 1.25` pixels tall in game units (`u = PS * 170`, about 132), with feet at the local origin `(0, 0)`.

## The sprite sheet

`assets/sprites/BodyRush_elf_run_sheet.webp`, 1536 × 1152, a 4 × 2 grid of 384 × 576 cells:

```
| 1 R contact | 2 R down | 3 R push-off | 4 airborne |
| 5 L contact | 6 L down | 7 L push-off | 8 airborne |
```

In every cell the planted boot sits on a ground line 20 px above the cell's bottom, centred horizontally. Frames 4 and 8 are lifted 24 px for the airborne moment.

## The change, in three small edits to `js/game.js`

**1. Load the sheet** (add near the top, after line 3):

```js
var ELF = new Image(), elfReady = false;
ELF.onload = function(){ elfReady = true; };
ELF.src = 'assets/sprites/BodyRush_elf_run_sheet.webp';
var ELF_CW = 384, ELF_CH = 576, ELF_FOOT = 20; // cell size, ground-line offset
var runPhase = 0;                              // animation clock
```

**2. Advance the animation** inside `update(dt)`, in the run section (after the speed is computed):

```js
runPhase += dt * (10 + (sp - .42) * 14);   // about 10 fps at the start, about 16 at top speed
```

**3. In `drawPlayer`, replace lines 539–577** (from `ctx.save();ctx.scale(1,sq);` down to its matching `ctx.restore();`, just before the shield bubble) with:

```js
if (elfReady) {
  var f = g.jt >= 0 ? 3 : Math.floor(runPhase) % 8;  // hold the airborne frame while jumping
  var sx = (f % 4) * ELF_CW, sy = Math.floor(f / 4) * ELF_CH;
  var h = u * 1.45, w = h * ELF_CW / ELF_CH;          // on-screen size; tune 1.45 to taste
  ctx.save(); ctx.scale(1, sq);                       // keeps the duck squash
  ctx.drawImage(ELF, sx, sy, ELF_CW, ELF_CH,
                -w / 2, -h * (1 - ELF_FOOT / ELF_CH), w, h);
  ctx.restore();
} else {
  /* the existing drawn elf stays here as the fallback */
}
```

That keeps everything else exactly as it is: hit-blink, jump arc, duck squash, lane lean, boost glow, magnet ring, shield bubble, shadow, and collisions. Collisions use lanes and timing, not the drawing.

## Things to know

- **The sprite shows the elf from behind.** The drawn elf faces the camera. Behind is correct for a runner heading into the screen, so this is an improvement, but the face, cheeks and smile disappear.
- **Size:** the art is more detailed than the current elf. Start with `h = u * 1.45` and adjust after seeing it in play.
- **Loading:** the sheet is 270 KB. Until it loads (or if the file is missing), the existing drawn elf is used automatically.
- **Single-file option:** to keep a one-file version (like `legacy/`), the sheet can be embedded as a `data:image/webp;base64,...` string instead of a file path.
- **Paths:** use the relative path `assets/sprites/...` exactly as above. It works on GitHub Pages under any repository name.
