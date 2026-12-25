# Tinkreel

Paste a hardware reel or a LinkedIn post. Tinkreel works out what the project is, tells you if you can build it now, and gives you everything you need to build it.

**Live site:** https://tinkreel.netlify.app

![The front page](docs/front.webp)

## What it does

- **Reads the post.** It watches the reel and reads the caption, then finds the parts, the difficulty, the hours and the cost.
- **Sorts it for you.** Each project goes into Build now, Within reach, Slightly ambitious or Ambitious, based on your semester, what you have built, your time and your budget. You can move it yourself.
- **Prepares the build.** Parts with Lamington Road prices, a wiring diagram, code, steps and a 3D model you can open up.
- **Makes the files.** 3D print files (STL, STEP and OpenSCAD) and a full KiCad project with schematic, board, footprints and 3D view.
- **Works with other AI tools.** Every project, model and board comes with a prompt. Tinker exports a whole project, and reads the changed version back in.
- **Keeps track.** Roadmap by semester, shopping list, kit, finished projects and deadlines. It works on a phone, in light and dark, and opens without a connection.

| | |
|---|---|
| ![Home](docs/home.webp) | ![A project](docs/project.webp) |

![The circuit board of a project](docs/pcb.webp)

## How it is made

Plain HTML, CSS and JavaScript with no build step, and Netlify Functions behind it.

| Folder | What is in it |
|---|---|
| `public/` | The app that runs in the browser |
| `public/js/pcb.js`, `kicad.js` | Lay out the circuit board and write the KiCad project |
| `public/js/cad.js` | Cuts the printable parts and the case |
| `public/js/tinker.js` | Exports a project and reads a changed one back |
| `netlify/functions/` | `api` answers the app, `work` does the slow jobs, `clip` hands the AI one video at a time |
| `netlify/lib/` | Reads posts, asks the AI, checks prices, stores everything in Netlify Blobs |
| `test/` | Every check, with a few sample projects |
| `tools/` | Release script, draft builder, and the scripts that render the robot story and icons |

## Run it on your computer

You need Node 22 or newer.

```bash
npm install
npm test                      # boards, KiCad projects, print files and Tinker
bash test/live.sh             # the whole site with sample projects, at http://localhost:8787
```

Log in with `test@example.com` and `lamington1`. This copy keeps everything in memory and uses ready-made AI answers, so it costs nothing.

`npm run test:all` also clicks through every page. It needs Google Chrome, Python and `pip install playwright`.

## Put it on your own Netlify site

1. Pick a long random setup code. Put its SHA-256 hash, in hex, in `SETUP` at the top of `netlify/functions/api.mjs`.
2. Run `npm install`, then `npx netlify deploy --prod`.
3. Open `https://your-site/#setup-YOURCODE` and make the owner account. The code stops working after that.

The AI runs through Netlify's AI Gateway, capped at $0.85 a month. Set `AI_MONTH_USD` to change the cap, or add a Gemini key under Settings to stop using it.

## Good to know

The boards pass KiCad's own checks, but nobody has ordered one yet. Test the circuit on a breadboard, print the paper test, and check the board in KiCad before you order. Print one small piece before the whole case.

## Made with

- [three.js](https://threejs.org) (MIT) for 3D, [Manifold](https://github.com/elalish/manifold) (Apache 2.0) for the CAD parts
- Gabarito, Figtree and IBM Plex Mono (SIL Open Font License, see `public/fonts/`)
- FFmpeg 7.1.1 (LGPL 2.1 or later) in `netlify/bin/ffmpeg`, built from the [unchanged source](https://github.com/FFmpeg/FFmpeg/tree/n7.1.1) with only the parts this needs
