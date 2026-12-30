# Six against history

**[Play it in your browser](https://killtony.github.io/six-against-history/)**

An isometric action game for the browser. You command six modern elite operators, each with their own weapon and two skills, and fight through 16 eras: from the first living organisms to dinosaurs, apes, Neanderthals, Sumer, Egypt, Rome, knights, Napoleon's armies, both World Wars and the present day.

## Controls

| Input | Action |
|---|---|
| WASD or arrows | Move |
| Mouse | Aim and fire |
| 1-6, Tab | Switch operator |
| Q, E | Skills |
| Space | Roll |
| R | Reload |
| Right-click | Send the squad to a spot |
| F | Regroup |
| T | Teammate skills on or off |
| M | Sound on or off |
| Esc or P | Pause |

On a phone, the left thumb moves and the right thumb aims and fires.

## Run it locally

There is no build step. Serve the folder with any static web server, for example:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## How it is put together

- `js/data.js`: operators, perks, enemies and eras
- `js/sim.js`: game rules, with no rendering code
- `js/models.js`: procedural 3D models
- `js/render.js`: drawing, using three.js r128 from cdnjs
- `js/audio.js`: synthesised sound and music
- `js/ui.js`: screens, input, saving and the main loop
