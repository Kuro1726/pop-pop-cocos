# Game feel

**Three words:** sleepy, crisp, cheering.
**Material:** soft candy. Tiles squash and wobble, and break with a crisp pop.
**Own effect:** the tiles are asleep and wake up for what the player does. All idle, hover, win and lose reactions grow out of this.
**Left out on purpose:** flash and shouts on a plain line, laughter outside a won level or a record, slow motion anywhere but the deciding line.

| Moment | What happens | Numbers |
| --- | --- | --- |
| New board | tiles tumble in, bottom rows first, then the three pieces | 55 ms per row, up to 130 ms at random, 190 ms fall |
| Waiting | a tile opens its eyes, a piece in the tray hops | every 0.9 to 2.4 s, every 1.8 to 3.2 s |
| Hovering | tiles beside the spot wake up | |
| Landing | squash, dust, neighbours jump | 0.13 cell |
| Wrong spot | tiles in the way turn red and shake, two dull knocks | 420 ms |
| Plain line | crisp pop | 140 ms charge |
| Points | sparks fly to the counter, then it runs | 3 to 7 sparks, 620 ms |
| Deciding line | music silent, camera leans in, big blast, everybody left cheers | 760 ms charge, 6.5% zoom, 2 waves |
| Lost | the pieces shake, the board dozes off from the bottom | 70 ms per row |
| Shake | thrown towards the blast, then springs back | 220 to 970 ms |
| Vibration (app) | touch 12 ms at 80, landing 18 at 130, line 24 at 140, big blast 45/32/24 at 255/170/90 | strength up to 255 |

`node tools/moments.mjs` photographs these moments.
