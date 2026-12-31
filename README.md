<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.webp">
  <img src="docs/banner-light.webp" width="100%" alt="Tinkreel. Saved it? Build it. A small white robot climbs out of a phone, opens up to show its parts, and closes again.">
</picture>
</p>

<p align="center">
  <a href="https://tinkreel.netlify.app"><img src="docs/open.webp" height="48" alt="Open Tinkreel"></a>
  <br>
</p>

You save a reel of a cool build and never make it, because you don't know if you can, what to buy, or where to start. Paste the link into Tinkreel. It works out the project, tells you honestly if you can build it now, and prepares everything you need.

## Know if you can build it

Tinkreel compares each project with your semester, the skills you have, your free hours and your budget. Your starting skills come from [the subjects VIT teaches in your branch](docs/vit-subjects.md), and every project you finish adds to them. Then it sorts it into Build now, Within reach, Slightly ambitious or Ambitious. The parts come with Lamington Road prices.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/project-dark.webp">
  <img src="docs/project-light.webp" width="100%" alt="A project page: a motion camera marked Within reach, with its difficulty, hours, cost and a 3D model.">
</picture>
</p>

## Checked before you build

Every new project is made, then gone over again like a strict engineer would: power, voltages, pins, batteries, code and steps. What is wrong gets fixed, and the fix is checked once more. You can run a safety check yourself at any time. It ends with a short list to do by hand before the first power-on.

## Find people to build it with

Post a project and say who you need: someone for the code, the case or the report. People ask to join, and you see their profile next to the request before you choose. You can also look through people who want a team and ask them yourself. The team then gets one place for contacts, jobs and messages. You can also copy a plan someone else finished, with its wiring, code and steps.

A profile shows up to three projects, up to five skills and whether the person wants a team. The skill levels come from what they have built, not from what they claim. If a project is for a competition or an exhibition, the post says where and when.

Everyone has a private bench. Emails are never shown, and a contact only goes to people in the same team. Signing up takes an email and a password. The owner can close new sign-ups in Settings.

## Tells you before it is due

Turn on alerts for a phone in Settings, and it tells you 7, 3 and 1 day before a project is due, at six in the evening. It also tells you when someone asks to join your team or answers you, and nothing else. Alerts go from this site's own server straight to your browser's push service, sealed so only your device can read them.

## Kept safe

Passwords are stored only as slow, salted hashes. Guessing locks out after eight tries, even when they all arrive at once. Nobody can read or change another person's bench, and links, files and plans from strangers are treated as harmful until checked. Projects are copied every night, so a mistake can be undone.

`npm test` attacks the server in 200 ways each time, from guessed passwords to files that pretend to be videos and alerts aimed at someone else's phone.

## Get your own circuit board

Every wiring diagram becomes a real two-layer board. You see it from both sides and in 3D.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark.webp">
  <img src="docs/board-light.webp" width="100%" alt="The board of the motion camera, flat on the left and in 3D with its parts on the right.">
</picture>
</p>

Then open it in KiCad and make it yours. The download is a full project, with the schematic, board, footprints and 3D view linked together.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/kicad-dark.webp">
  <img src="docs/kicad-light.webp" width="100%" alt="The same board open in the KiCad PCB editor.">
</picture>
</p>

## Print the parts

Tinkreel turns the 3D model into pieces for your printer, and makes a case that fits the board. You get STL, STEP and OpenSCAD files, and a guide with the material and settings.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/print-dark.webp">
  <img src="docs/print-light.webp" width="100%" alt="The motion camera taken apart, next to the printed case with its lid lifted off the board.">
</picture>
</p>

## Take it anywhere

It works on your phone, in light and dark, and opens without a connection. Every model, board and project comes with a prompt for any AI tool. Tinker exports the whole project, and reads the changed version back in. A project you finished before Tinkreel comes in the same way: one prompt for the chat where you made it, and one file back.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/phone-dark.webp">
  <img src="docs/phone-light.webp" width="100%" alt="Three phones: the home page with eight semesters drawn as pins, a project in the dark theme, and its circuit board.">
</picture>
</p>

## Run it on your computer

You need Node 22 or newer.

```bash
npm install
npm test            # circuits, accounts and teams, boards, print files, Tinker and past projects
bash test/live.sh   # the whole site with sample projects, at localhost:8787
```

Log in with `test@example.com` and `lamington1`. This copy keeps everything in memory and uses ready-made AI answers, so it costs nothing.

<details>
<summary><b>What is in each folder</b></summary>
<br>

The app is plain HTML, CSS and JavaScript with no build step. Netlify Functions run behind it.

| Folder | What is in it |
|---|---|
| `public/` | The app that runs in the browser |
| `public/js/pcb.js`, `kicad.js` | Lay out the circuit board and write the KiCad project |
| `public/js/cad.js` | Cuts the printable parts and the case |
| `public/js/tinker.js` | Exports a project and reads a changed one back |
| `public/js/community.js`, `profile.js` | Posts, teams and messages, and the profile of each person |
| `public/js/levels.js` | Branches, [subjects](docs/vit-subjects.md), skills and team roles. The server uses the same file |
| `netlify/functions/` | `api` answers the app, `door` guards logging in, `nightly` starts the copies, `evening` the deadline alerts, `work` does the slow jobs, `clip` hands the AI one video at a time |
| `netlify/lib/crew.mjs`, `profile.mjs` | The rules of the community: who can do what, and who sees what |
| `netlify/lib/auth.mjs`, `backup.mjs` | Accounts, locking out guesses, and the nightly copies |
| `netlify/lib/push.mjs`, `alerts.mjs` | Sends alerts to a device, and decides who gets one and when |
| `netlify/lib/` | Reads posts, asks the AI, checks prices, and stores everything in Netlify Blobs |
| `test/` | Every check, with a few sample projects. `npm run test:all` also clicks through every page, and needs Google Chrome, Python and `pip install playwright` |
| `tools/` | Release script, draft builder, and the scripts that draw the robot, the icons and these pictures |

</details>

<details>
<summary><b>Put it on your own Netlify site</b></summary>
<br>

1. Pick a long random setup code. Put its SHA-256 hash, in hex, in `SETUP` at the top of `netlify/functions/api.mjs`.
2. Run `npm install`, then `npx netlify deploy --prod`.
3. Open `https://your-site/#setup-YOURCODE` and make the owner account. The code stops working after that.

The AI runs through Netlify's AI Gateway, capped at $0.85 a month. Set `AI_MONTH_USD` to change the cap, or add a Gemini key under Settings to stop using it. Everyone except the owner gets a small share of the included AI each month, and can add a key of their own.

</details>

## Before you order or print

The boards pass KiCad's own checks, but nobody has ordered one yet. Build the circuit on a breadboard, print the paper test, and look over the board in KiCad first. Print one small piece before the whole case.

## Credits

Made by [Swarit Khanang](https://github.com/johnlee-27).

The list of VIT subjects started from [PEAK](https://github.com/NotRachittt/PEAK-Personal-Education-Academic-Keeper) by Rachit Shrirame (MIT, see [docs/vit-subjects.md](docs/vit-subjects.md)).

3D by [three.js](https://threejs.org) (MIT). Solid parts by [Manifold](https://github.com/elalish/manifold) (Apache 2.0). Fonts are Gabarito, Figtree and IBM Plex Mono (SIL Open Font License, see `public/fonts/`). Video stills by FFmpeg 7.1.1 (LGPL 2.1 or later), built from the [unchanged source](https://github.com/FFmpeg/FFmpeg/tree/n7.1.1) with only the parts this needs.
