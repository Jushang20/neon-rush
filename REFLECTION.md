# Neon Rush — GAME 220 reflection

**Jushang Gorantla · Penn State**

My starting idea was that the city should notice where I was running. If it picks a lane at random, I might survive by accident. If it locks onto my lane, I have a decision to make every time. I can move over for 25 points, or I can stay, let a barrier get close, and jump it for 35. I wanted that extra ten points to tempt people who play arcade games for a high score.

I worked with ChatGPT to make the initial draft. For the final, I chose to keep City Retaliation, asked for fairer lane changes and collisions, and proposed giving the player an exit after 60 seconds. ChatGPT inspected the prototype, wrote and revised the final code and pixel artwork, synthesized the sound cues, and ran the automated browser tests. The game uses HTML, CSS, JavaScript, Canvas, and Web Audio. The final build uses no third-party artwork, audio recordings, templates, or game libraries.

The most important change was less than half a second. The prototype’s warning counted down to zero, then waited another 0.48 seconds before checking for a hit. That made the number on screen a poor guide for when to roll. In the final game, the warning, approaching obstacle, and collision check share one clock. The city commits to a lane. If I leave just before impact, I’m safe. If I return to that lane before impact, I need the right counter. The three districts shorten the warning from 2.35 to 1.65 seconds, so the final stretch asks me to react faster while keeping the same rules.

The October 18 repository history records about 21 minutes between the first commit and the corrected playable filename. That covers the upload session. My total hands-on time across the prototype and December revision was not recorded here. One automated browser run reached the exit with three health points and 1,220 points. A separate run lost all three health points. Checking that the clock stopped on both screens mattered because survival time contributes to the score.

What I take from this project is how much one clear signal can do. A first-time player should be able to explain why a hit happened. My next playtest would be to hand the game to someone without explaining the controls and watch the first barrier and the first pair of roll hazards. If they understand which move to use but consistently press it early, I would adjust the timing cue before changing the difficulty.
