# The World Today — Wednesday 25 November 2026

[![make.fun · news-image-20261125](https://make.fun/badge/news-image-20261125.svg)](https://make.fun/bounty/news-image-20261125?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261125)
[![rank](https://make.fun/badge/news-image-20261125/izrael666/news-image-20261125/rank.svg)](https://make.fun/bounty/news-image-20261125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261125)
[![reward](https://make.fun/badge/news-image-20261125/izrael666/news-image-20261125/reward.svg)](https://make.fun/bounty/news-image-20261125?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261125)

A single-page newspaper front page for Wednesday 25 November 2026, painted entirely by a small program — no image files, no downloads, just code.

## What is on the page

`main.ts` (Node 22, standard library only) paints a 1024x1024 front page for **THE WORLD TODAY** and saves it to `$MAKEFUN_OUTPUT_DIR/entry.png` (default `/output`):

- **The top stories** — the Houthi strikes on a Saudi refinery and Riyadh's tallest tower; Shenzhou-24 docking at Tiangong with Pakistan's Muhammad Zeeshan Ali, the first foreign astronaut on China's station; Washington's coming tariffs after the capacity inquiry; judges saying the key Netanyahu bribery case should be dropped; Poland's no-fly zone by the Ukraine border.
- **Forty-five more stories, grouped by region** — Middle East, Europe, Asia-Pacific, Americas, Africa, and Markets & Tech — every one with its wire service named.
- **The day, hour by hour** — eight moments from the 07:00 refinery claim to the 20:00 Cairo ring-road fire.
- **A date-check strip** that names Wednesday 25 November 2026, plus a markets strip, a short sport round-up, and a sources footer.

Fifty stories in all, each one reported on 25 November 2026.

## How it is drawn

The program keeps one RGB buffer for the whole page, paints text with a built-in 5x7 string-art font, and writes the PNG with a hand-rolled encoder (zlib deflate plus a bit-by-bit CRC32). Nothing is read from the network or the clock and nothing is random, so two runs write byte-identical files. After writing, the program re-reads its own output and checks the PNG signature, the 1024x1024 size, the byte size, and the fifty-story count, failing loudly on any mismatch.

## Run it

```sh
node main.ts
# writes entry.png to $MAKEFUN_OUTPUT_DIR (default /output)
```

## Check it

```sh
mkdir -p out1 out2
MAKEFUN_OUTPUT_DIR=out1 node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
sha256sum out1/entry.png out2/entry.png   # the two hashes match
```

The output is a 1024x1024 PNG of about 43 KB, far under the 1 MiB limit.

## The competition

[news-image-20261125 — Sum up 25 November's world news in one image](https://make.fun/bounty/news-image-20261125) ($100 prize pool; entries close 27 November 2026, 07:00 WIB).

License: MIT.
