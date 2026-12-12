# Codebound Isles

A 3D fantasy RPG that runs in the browser. Explore an island, take quests from villagers, and fight sheep, slimes, wolves, skeletons and finally Null the Dragon. Every fight is a coding challenge: write a short program from scratch, get it checked, fix it, and win coins and XP.

The game idea is mine: an RPG where you have to write code to beat each monster. Claude (an AI assistant) wrote the code for it. I'm using it to practice coding and to learn what it takes to build a game like this.

## Play it

**[Play Codebound Isles](https://typennewell.github.io/codebound-isles/)** in your browser. There's nothing to install.

## How to play

- **Move:** W A S D or the arrow keys (hold Shift to run). On a phone, use the on-screen stick.
- **Camera:** drag to turn, scroll to zoom.
- **Talk / fight:** Space
- **Potion:** H · **Quests:** Q · **Spellbook:** B

## What's in it

- **Monsters by topic:** sheep (math and basics), slimes (if/else and Strings), wolves (loops and arrays), skeletons (classes and objects), and a dragon boss
- **Three languages:** pick Java, Python, or JavaScript for your answers
- **Your code gets checked** against hidden tests, with hints when you're stuck
- **Rewards:** coins, XP, levels, better weapons, and potions
- **Saves your progress** in your browser

## Coming soon: final exam update

I have a final exam coming up, so I'll be adjusting the game to fit the topics on my final exam review. The monsters' coding challenges will change to match what the review covers, so playing the game doubles as studying for the final.

## Good to know

- The 3D graphics use three.js, loaded from the internet, so you need a connection.
- The **Sage** (an AI helper that gives extra hints) only works when the game is opened as a claude.ai Artifact. Everything else works normally on GitHub.

## Files

| File | Job |
|------|-----|
| `index.html` | The page, layout, and styles |
| `game.js` | The 3D world, movement, HUD, quests, and fights |
| `data.js` | Monsters, items, quests, and villagers |
| `challenges.js` | The coding challenge for each monster |
| `codegen.js` | Turns each challenge into starter code and tests for Java, Python, and JavaScript |
| `javart.js` | Runs your code in the browser so it can be checked |
