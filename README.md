# Neon Rush: Where the City Fights Back

[Play Neon Rush](https://jushang20.github.io/neon-rush/) · [GAME 220 reflection and credits](./REFLECTION.md)

Escape through three districts in 60 seconds with at least one integrity point. City Retaliation locks onto your current lane. Reach an open lane for 25 points, or time the matching counter in that lane for 35. Entering a marked construction site raises a building. If it reaches you, you lose one integrity point and one score point. Each second survived adds 10 points. Three hits end the run.

## Controls

| Input | Action |
| --- | --- |
| A / D or left / right arrow | Move one lane. A new keypress moves again. |
| Space, W, or up arrow | Jump a low barrier. |
| S or down arrow | Slide under an overhead laser. |
| X or Shift | Roll through falling debris or a road surge. The cooldown is 2.15 seconds. |
| P or Escape | Pause or resume. Restart is available on the pause screen. |
| Enter | Start, resume, or play again from the corresponding screen. |
| M | Toggle sound. |

The five visible movement buttons also work with a mouse or touchscreen. Leaving the window pauses the run. The game remembers the personal best and sound preference when browser storage is available.

## From the prototype to the final

The prototype at commit `8db4cbc` contained the complete game in `index.html`. Its original arrow and letter controls, lane-targeting rule, camping pressure, four hazards, three health points, survival score, counter bonus, dodge bonus, roll cooldown and high score remain part of the game. The final separates the interface, rules and drawing into small static files.

| File | Purpose |
| --- | --- |
| `index.html` | Entry point, menus, dashboard, controls and field guide. |
| `styles.css` | Responsive layout, menu states and keyboard focus. |
| `game.js` | Run state, timing, inputs, targeting, collision resolution, scoring and synthesized sounds. |
| `city.js` | Cached district skylines, perspective road, hand-defined pixel shapes, character poses, hazards and exit gate. |
| `README.md` | Developer notes and test guide. |
| `REFLECTION.md` | Design reflection and AI acknowledgment. |

### How a hit works

1. `beginAttack()` copies the current lane into the attack. The city can shorten the wait before its next lock if the runner stays in one lane. Once issued, a warning keeps its full duration and its original lane. The lane map shows the counter, open exits and construction sites for this attack.
2. The obstacle moves down the same perspective projection as the lane markers. In the last half-second the prompt changes to **NOW** and a distinct tone plays. Each action lasts long enough to cover that window.
3. At impact `resolveStrike()` checks the committed lane and active action once. An open lane earns a dodge. Switching into a marked site raises a building there. You can cross or leave that lane before impact. Occupying it at impact costs one integrity point and one score point, including if a jump, slide or roll is active. Staying in the marked lane with its matching move earns a counter. A wrong move in the locked lane costs one health. An accepted lane input changes the logical and displayed lane immediately.
4. A resolved attack fades before the city can lock again. One attack cannot remove multiple health points. The final stretch starts only attacks that can reach the player before escape.

### Progression and presentation

| Active time | District | Base warning | Base wait after fade | Construction pressure |
| --- | --- | --- | --- | --- |
| 0–20 seconds | Signal Row | 2.35 s | 1.55 s | First attack has two open exits. Some later locks mark a site. |
| 20–40 seconds | Arcade Ward | 1.85 s | 1.18 s | Every new attack marks at least one site. |
| 40–60 seconds | Exit Gate | 1.45 s | 0.98 s | Every other attack marks both alternate lanes. |

After one successful lane dodge, the city marks at least one alternative on the next lock. After two in a row it marks both, and the runner must counter to avoid damage. A counter or hit resets this streak. A roll warning can extend enough for a previous roll to recharge before the NOW cue. A district change affects future warnings. A lock already in progress keeps the duration it started with. The mint gate comes into view during the final district. Pink marks the dangerous lane, amber marks the counter window, and text identifies the hazard and names the action. The soundtrack consists of short locally synthesized cues. No asset downloads or build tools are required.

### Local play and publishing

Open `index.html` directly, or run `python -m http.server 8000` in the project folder and open `http://localhost:8000/`. The game needs a modern desktop browser. For GitHub Pages, keep the four runtime files together in the repository root. The publishing source for a branch deployment is **Settings → Pages → Deploy from a branch → main → / (root)**. After a push, allow the Pages deployment to finish and reload the playable URL.

### Test guide

| Feature | Check |
| --- | --- |
| Target lock | Wait for a center-lane lock, move right and watch the marker stay in the center. Stay right through impact for +25. Return before impact without a counter to take one hit. |
| Buildings and adaptive locks | Dodge twice in a row. On the third warning, enter a SITE to raise a TOWER. Stay until impact for one health and one score point of damage. On a fresh run, leave the tower lane and return to counter before impact to earn 35 instead. |
| Barrier and laser | Stay in the marked lane. Press jump at NOW for the low barrier and slide at NOW for the laser. Each successful counter adds 35. |
| Debris and surge | Roll at NOW on each. Try rolling twice immediately and watch the recharge indicator. A lane change remains available during cooldown. |
| Loss and restart | Stay in the marked lane without countering. Three hits show Game Over, score and survival time. Wait, then restart and check health and the timer. |
| Victory | Counter through 60 seconds, using open lanes when available. Victory shows the final score and 60.0 seconds. Wait and check the score stays fixed. Play again. |
| Pause and focus | Pause during a warning, wait several seconds, and resume. The warning resumes at the same point. Switching away also pauses. |
| Sound and storage | Toggle sound, finish a run, and refresh. Check the saved preference and best score. |
| First-time playtest | Have a new player describe the marked lane and counter during their first run. Record where the first avoidable hit happens before adjusting the district timings. |

### Assignment checklist

| Category | Evidence |
| --- | --- |
| Browser playable · 15 | GitHub Pages URL and static browser entry point. |
| Three or more mechanics · 15 | Lane switching, jump, slide, cooldown roll, retaliation and risk/reward scoring. |
| Win and loss · 15 | A 60-second escape and a three-hit loss, each with frozen results and replay. |
| Vision and audience · 5 | A cyberpunk survival runner built around short replayable runs and high scores. |
| Reflection · 15 | Separate reflection covers process, technologies, AI use, timing issues, recorded time and future playtesting. |
| Intentional design · 10 | Consistent lane geometry, distinct sprites and cues, themed districts, timed feedback, clickable controls and optional audio. |
