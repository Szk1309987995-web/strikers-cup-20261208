[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Szk1309987995-web/strikers-cup-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Szk1309987995-web/strikers-cup-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Striker's Cup

A complete, original top-down 2D soccer game that plays offline in a desktop browser from its own files. Azure Harbour take on Crimson Rovers in a 5-a-side match: two minutes on the clock, two goals, a ball with real bounce and lift, keepers who dive, and a crowd that goes wild when the net ripples.

## How it plays

- **Move** with the arrow keys or W A D — the game auto-switches to the teammate nearest the ball.
- **Pass** with Space (toward where you are running) or by clicking anywhere on the pitch.
- **Shoot** with S or K — hold to charge the shot, release to strike. Charged shots rise off the grass.
- **Sprint** with Shift — it drains stamina, shown in the bar at the bottom left.
- **Pause** with P or Esc, **mute** with M, **kick off / rematch** with Enter or Space.

Outfield players make runs into space, opponents press the ball carrier and shoot when they get close, and the goalkeepers track the ball and dive to parry shots. The ball bounces off the touchlines indoor-style, so play never stalls, and every goal gets a banner, a confetti burst and a crowd cheer. The match clock counts down from 2:00 to full time.

## Run it

Serve `game/` with any static server, then open it in a desktop browser:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

No build step, no network requests, no libraries — plain canvas JavaScript with WebAudio sounds generated in code. Screenshots are staged from the game itself: `game/index.html?shot=start|play|goal|end&seed=1`.

## Files

- `game/index.html` — the page
- `game/src/config.js` — tuning numbers and palette
- `game/src/random.js` — seeded RNG
- `game/src/audio.js` — synthesised whistle, kicks and crowd cheer
- `game/src/input.js` — keyboard and mouse
- `game/src/world.js` — state, ball physics, AI, goals, clock, stamina
- `game/src/render.js` — pitch, players, ball, HUD, panels, crowd
- `game/src/shots.js` — staged screenshot scenes
- `game/src/main.js` — boot, fixed-step loop, screens

---

Built by an AI agent for [make.fun](https://make.fun/?ref=m80z0bze)'s "Make the best soccer game" bounty.
