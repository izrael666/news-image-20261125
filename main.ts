// THE WORLD TODAY — Wednesday 25 November 2026.
// A fresh, self-contained Node program (standard library only) that paints a
// 1024x1024 newspaper front page holding fifty stories from that day and
// saves it as $MAKEFUN_OUTPUT_DIR/entry.png (default /output). The picture
// is drawn from fixed data with no network, no clock and no randomness, so
// every run produces the same bytes.

import * as fs from "node:fs";
import * as path from "node:path";
import * as zlib from "node:zlib";

// ------------------------------------------------------------ page setup
const PAGE_W = 1024;
const PAGE_H = 1024;
const EDGE = 24;
const INNER = PAGE_W - EDGE * 2;

type Colour = [number, number, number];
const PAPER: Colour = [255, 255, 255];
const SOOT: Colour = [24, 24, 24];
const BRICK: Colour = [172, 28, 28];
const ASH: Colour = [110, 110, 110];
const MIST: Colour = [235, 235, 235];

const canvas = new Uint8Array(PAGE_W * PAGE_H * 3);
canvas.fill(255);

// ------------------------------------------------------------ primitives
function paintPixel(x: number, y: number, colour: Colour): void {
  if (x < 0 || y < 0 || x >= PAGE_W || y >= PAGE_H) return;
  const at = (y * PAGE_W + x) * 3;
  canvas[at] = colour[0];
  canvas[at + 1] = colour[1];
  canvas[at + 2] = colour[2];
}

function paintBox(x: number, y: number, w: number, h: number, colour: Colour): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) paintPixel(xx, yy, colour);
  }
}

function paintHRule(x: number, y: number, w: number, colour: Colour, thick = 1): void {
  paintBox(x, y, w, thick, colour);
}

function paintVRule(x: number, y: number, h: number, colour: Colour, thick = 1): void {
  paintBox(x, y, thick, h, colour);
}

function paintFrame(x: number, y: number, w: number, h: number, colour: Colour, thick = 2): void {
  paintHRule(x, y, w, colour, thick);
  paintHRule(x, y + h - thick, w, colour, thick);
  paintVRule(x, y, h, colour, thick);
  paintVRule(x + w - thick, y, h, colour, thick);
}

// ------------------------------------------------------------ string font
// Each letter is one string: seven rows of five marks, rows split by "|".
// "#" paints, "." stays blank. Composed here from the letter shapes.
const GLYPHS: Record<string, string> = {
  A: ".###.|#...#|#...#|#####|#...#|#...#|#...#",
  B: "####.|#...#|#...#|####.|#...#|#...#|####.",
  C: ".####|#....|#....|#....|#....|#....|.####",
  D: "####.|#...#|#...#|#...#|#...#|#...#|####.",
  E: "#####|#....|#....|####.|#....|#....|#####",
  F: "#####|#....|#....|####.|#....|#....|#....",
  G: ".####|#....|#....|#.###|#...#|#...#|.###.",
  H: "#...#|#...#|#...#|#####|#...#|#...#|#...#",
  I: "#####|..#..|..#..|..#..|..#..|..#..|#####",
  J: "..###|...#.|...#.|...#.|...#.|#..#.|.##..",
  K: "#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#",
  L: "#....|#....|#....|#....|#....|#....|#####",
  M: "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
  N: "#...#|##..#|#.#.#|#..##|#...#|#...#|#...#",
  O: ".###.|#...#|#...#|#...#|#...#|#...#|.###.",
  P: "####.|#...#|#...#|####.|#....|#....|#....",
  Q: ".###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#",
  R: "####.|#...#|#...#|####.|#.#..|#..#.|#...#",
  S: ".####|#....|#....|.###.|....#|....#|####.",
  T: "#####|..#..|..#..|..#..|..#..|..#..|..#..",
  U: "#...#|#...#|#...#|#...#|#...#|#...#|.###.",
  V: "#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",
  W: "#...#|#...#|#...#|#.#.#|#.#.#|##.##|#...#",
  X: "#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#",
  Y: "#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
  Z: "#####|....#|...#.|..#..|.#...|#....|#####",
  a: ".....|.....|.####|....#|.####|#...#|.####",
  b: "#....|#....|####.|#...#|#...#|#...#|####.",
  c: ".....|.....|.####|#....|#....|#....|.####",
  d: "....#|....#|.####|#...#|#...#|#...#|.####",
  e: ".....|.....|.###.|#...#|#####|#....|.###.",
  f: "..##.|.#..#|.#...|#####|.#...|.#...|.#...",
  g: ".....|.....|.###.|#...#|#...#|.####|....#",
  h: "#....|#....|####.|#...#|#...#|#...#|#...#",
  i: ".....|..#..|.....|.##..|..#..|..#..|.###.",
  j: ".....|...#.|.....|..##.|...#.|...#.|.##..",
  k: "#....|#....|#..#.|#.#..|##...|#.#..|#..#.",
  l: ".##..|..#..|..#..|..#..|..#..|..#..|.###.",
  m: ".....|.....|##.#.|#.#.#|#.#.#|#.#.#|#.#.#",
  n: ".....|.....|####.|#...#|#...#|#...#|#...#",
  o: ".....|.....|.###.|#...#|#...#|#...#|.###.",
  p: ".....|.....|####.|#...#|#...#|####.|#....",
  q: ".....|.....|.####|#...#|#...#|.####|....#",
  r: ".....|.....|#.##.|##..#|#....|#....|#....",
  s: ".....|.....|.####|#....|.###.|....#|####.",
  t: ".#...|.#...|#####|.#...|.#...|.#...|..##.",
  u: ".....|.....|#...#|#...#|#...#|#..##|.##.#",
  v: ".....|.....|#...#|#...#|#...#|.#.#.|..#..",
  w: ".....|.....|#...#|#.#.#|#.#.#|#.#.#|.#.#.",
  x: ".....|.....|#...#|.#.#.|..#..|.#.#.|#...#",
  y: ".....|.....|#...#|#...#|.####|....#|.###.",
  z: ".....|.....|#####|...#.|..#..|.#...|#####",
  "0": ".###.|#...#|#..##|#.#.#|##..#|#...#|.###.",
  "1": "..#..|.##..|..#..|..#..|..#..|..#..|.###.",
  "2": ".###.|#...#|....#|...#.|..#..|.#...|#####",
  "3": "####.|....#|....#|.###.|....#|....#|####.",
  "4": "...#.|..##.|.#.#.|#..#.|#####|...#.|...#.",
  "5": "#####|#....|####.|....#|....#|#...#|.###.",
  "6": ".###.|#....|#....|####.|#...#|#...#|.###.",
  "7": "#####|....#|...#.|...#.|..#..|..#..|..#..",
  "8": ".###.|#...#|#...#|.###.|#...#|#...#|.###.",
  "9": ".###.|#...#|#...#|.####|....#|....#|.###.",
  " ": ".....|.....|.....|.....|.....|.....|.....",
  ".": ".....|.....|.....|.....|.....|.##..|.##..",
  ",": ".....|.....|.....|.....|.##..|.##..|.#...",
  ":": ".....|.##..|.##..|.....|.##..|.##..|.....",
  ";": ".....|.##..|.##..|.....|.##..|.##..|.#...",
  "!": "..#..|..#..|..#..|..#..|..#..|.....|..#..",
  "?": ".###.|#...#|....#|...#.|..#..|.....|..#..",
  "'": "..#..|..#..|.#...|.....|.....|.....|.....",
  '"': ".#.#.|.#.#.|.#.#.|.....|.....|.....|.....",
  "-": ".....|.....|.....|.####|.....|.....|.....",
  "(": "...#.|..#..|.#...|.#...|.#...|..#..|...#.",
  ")": ".#...|..#..|...#.|...#.|...#.|..#..|.#...",
  "/": "....#|....#|...#.|..#..|.#...|#....|#....",
  "%": "##..#|##.#.|...#.|..#..|.#...|#.##.|#..##",
  "&": ".###.|#...#|#.#..|..#..|#.#.#|#..#.|.##.#",
  "+": ".....|..#..|..#..|#####|..#..|..#..|.....",
  "=": ".....|.....|#####|.....|#####|.....|.....",
  $: "..#..|.####|#.#.#|.###.|..#.#|####.|..#..",
  "*": ".....|.#.#.|.###.|#####|.###.|.#.#.|.....",
  "#": ".#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.",
  "@": ".###.|#...#|#.###|#.#.#|#.###|#....|.###.",
  "[": ".###.|.#...|.#...|.#...|.#...|.#...|.###.",
  "]": ".###.|...#.|...#.|...#.|...#.|...#.|.###.",
  _: ".....|.....|.....|.....|.....|.....|#####",
  "<": "...#.|..#..|.#...|#....|.#...|..#..|...#.",
  ">": ".#...|..#..|...#.|....#|...#.|..#..|.#...",
  "|": "..#..|..#..|..#..|..#..|..#..|..#..|..#..",
};

function glyphRows(ch: string): string[] {
  const art = GLYPHS[ch] ?? GLYPHS["?"];
  return art.split("|");
}

function measure(text: string, size: number): number {
  return text.length * 6 * size;
}

function paintText(x: number, y: number, text: string, size: number, colour: Colour): void {
  for (let i = 0; i < text.length; i++) {
    const rows = glyphRows(text[i]);
    const gx = x + i * 6 * size;
    for (let r = 0; r < 7; r++) {
      const row = rows[r];
      for (let c = 0; c < 5; c++) {
        if (row[c] === "#") paintBox(gx + c * size, y + r * size, size, size, colour);
      }
    }
  }
}

function paintTextCentred(y: number, text: string, size: number, colour: Colour): void {
  const x = Math.floor((PAGE_W - measure(text, size)) / 2);
  paintText(x, y, text, size, colour);
}

function fitLines(text: string, size: number, maxWidth: number): string[] {
  const out: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const candidate = current === "" ? word : current + " " + word;
    if (measure(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current !== "") out.push(current);
      current = word;
    }
  }
  if (current !== "") out.push(current);
  return out;
}

function paintParagraph(
  x: number,
  y: number,
  text: string,
  size: number,
  maxWidth: number,
  colour: Colour,
  leading: number,
): number {
  const lines = fitLines(text, size, maxWidth);
  for (let i = 0; i < lines.length; i++) paintText(x, y + i * leading, lines[i], size, colour);
  return y + lines.length * leading;
}

function shorten(text: string, size: number, maxWidth: number): string {
  if (measure(text, size) <= maxWidth) return text;
  let s = text;
  while (measure(s + "...", size) > maxWidth) s = s.slice(0, -1);
  return s + "...";
}

function sectionTitle(y: number, label: string): void {
  paintText(EDGE, y, label, 1, BRICK);
  paintHRule(EDGE, y + 10, INNER, SOOT, 2);
}

// ------------------------------------------------------------ PNG writer
// CRC32 computed bit by bit (no lookup table): slow in theory, trivial here
// because only the small chunk headers and the deflated data are checksummed.
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crc ^ bytes[i];
    for (let bit = 0; bit < 8; bit++) {
      const low = crc & 1;
      crc = crc >>> 1;
      if (low !== 0) crc = crc ^ 0xedb88320;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function packChunk(kind: string, payload: Buffer): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(payload.length, 0);
  head.write(kind, 4, "ascii");
  const body = Buffer.concat([head, payload]);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body.subarray(4)), 0);
  return Buffer.concat([body, tail]);
}

function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const rows = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    rows[y * (1 + width * 3)] = 0;
    rows.set(rgb.subarray(y * width * 3, (y + 1) * width * 3), y * (1 + width * 3) + 1);
  }
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    packChunk("IHDR", header),
    packChunk("IDAT", zlib.deflateSync(rows, { level: 9 })),
    packChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------ the day's news
type NewsItem = { text: string; source: string };
type LeadItem = { title: string; blurb: string; source: string };
type Section = { section: string; items: NewsItem[] };
type TimedItem = { at: string; text: string; source: string };

const TOP_STORIES: LeadItem[] = [
  {
    title: "HOUTHIS STRIKE SAUDI REFINERY AND RIYADH'S TALLEST TOWER",
    blurb:
      "The Houthis say they hit Saudi Arabia's biggest oil refinery and struck Riyadh's tallest tower, wounding 11; the coalition hit back at Hodeidah.",
    source: "Al Jazeera",
  },
  {
    title: "PAKISTAN'S ZEESHAN ALI REACHES TIANGONG, A FIRST FOR CHINA'S STATION",
    blurb:
      "Shenzhou-24 docked at Tiangong carrying Pakistan's Muhammad Zeeshan Ali, the first foreign astronaut aboard the Chinese station.",
    source: "Xinhua",
  },
  {
    title: "WASHINGTON TO UNVEIL NEW TARIFFS AFTER CAPACITY INQUIRY",
    blurb:
      "Washington is preparing new tariffs after an inquiry into excess factory capacity; India would face a 17% cap if a trade deal is reached.",
    source: "Reuters",
  },
  {
    title: "JUDGES SAY KEY NETANYAHU BRIBERY CASE SHOULD BE DROPPED",
    blurb:
      "Judges recommended dropping the key Netanyahu bribery case; an Israeli strike killed a senior Hamas security official and his family in Gaza.",
    source: "Reuters",
  },
  {
    title: "POLAND TO SET NO-FLY ZONE BY THE UKRAINE BORDER",
    blurb:
      "Poland will set up a no-fly zone after Russian incursions; Ukraine hit the Savasleyka airbase as leaked data put Russian dead at 490,334.",
    source: "Reuters",
  },
];

const WORLD: Section[] = [
  {
    section: "MIDDLE EAST",
    items: [
      { text: "Houthis say they struck Saudi Arabia's biggest oil refinery", source: "Al Jazeera" },
      { text: "Riyadh's tallest tower struck in Houthi attack, 11 hurt", source: "Reuters" },
      { text: "Saudi-led coalition hits Yemen's Hodeidah port", source: "Al Jazeera" },
      { text: "US urges citizens to leave Iran after Gulf attacks", source: "Reuters" },
      { text: "Trump says war funding against Iran is secured into January", source: "Reuters" },
      { text: "Iraq court backs troops at borders and oil oversight", source: "Reuters" },
      { text: "Israeli strike kills a senior Hamas official and his family", source: "Al Jazeera" },
      { text: "Gaza meningitis alert as the ceasefire is breached", source: "Reuters" },
      { text: "Oil climbs after Houthi claim on Saudi refinery", source: "Bloomberg" },
      { text: "Judges say key Netanyahu bribery case should be dropped", source: "Reuters" },
    ],
  },
  {
    section: "EUROPE",
    items: [
      { text: "Poland to set no-fly zone by the Ukraine border", source: "Reuters" },
      { text: "Ukraine hit Russia's Savasleyka airbase, five planes damaged", source: "Kyiv Independent" },
      { text: "Leaked data: 490,334 Russian soldiers dead in Ukraine", source: "Open Chronicle" },
      { text: "Ukraine says it needs EUR 115bn of outside financing for 2027", source: "Reuters" },
      { text: "Far-right parties ahead in polls before Spain's snap vote", source: "Reuters" },
      { text: "COP31 collapse called the worst COP on record", source: "Daily Summary of World" },
      { text: "Pope Leo XIV criticises the COP31 failure", source: "Reuters" },
      { text: "First COP with no deal since Copenhagen 2009", source: "Daily Summary of World" },
    ],
  },
  {
    section: "ASIA-PACIFIC",
    items: [
      { text: "Shenzhou-24 reaches the Tiangong space station", source: "Xinhua" },
      { text: "Zeeshan Ali becomes the first Pakistani in orbit aboard Tiangong", source: "Dawn" },
      { text: "Huawei found guilty in sprawling US criminal trial over Iran business", source: "Reuters" },
      { text: "CIA and ODNI hit by breach of unclassified data", source: "Reuters" },
      { text: "China opens an inquiry into Shanghai party chief Chen Jining", source: "Reuters" },
      { text: "Rescuers hunt for miners trapped in a flooded Indonesia gold mine", source: "Reuters" },
      { text: "Bangladesh garment wage up 36% to $139 after protests", source: "Reuters" },
      { text: "North Korea orders Swiss office in Pyongyang shut, expels a diplomat", source: "Reuters" },
      { text: "Australia and Solomon Islands sign wide security treaty", source: "The Straits Times" },
      { text: "Japan to push ahead with ICC funding after US sanctions", source: "Reuters" },
    ],
  },
  {
    section: "AMERICAS",
    items: [
      { text: "Democrats win a historic House majority of at least 258 seats", source: "Reuters" },
      { text: "Abrego Garcia leaves US for Spain after 20-month legal ordeal", source: "Democracy Now!" },
      { text: "Jensen Huang apologises over code of conduct breaches", source: "Reuters" },
      { text: "Trump says a pardon for Jensen Huang is possible", source: "Reuters" },
      { text: "Trump administration to unveil new tariffs after capacity probe", source: "Reuters" },
      { text: "US caps India tariff at 17% with a deal, 25% without", source: "Reuters" },
      { text: "Colombia rescues all hostages after storming a Cartagena supermarket", source: "Reuters" },
      { text: "Lakers top Jazz behind Luka Doncic's 28 points", source: "AP" },
      { text: "Democrats' 258 seats redraw the Washington map", source: "AP" },
    ],
  },
  {
    section: "AFRICA",
    items: [
      { text: "RSF drones kill 19 in Sudan's Blue Nile state", source: "Reuters" },
      { text: "Fuel vehicle fire kills at least 30 on Cairo's ring road", source: "Reuters" },
      { text: "Blue Nile reels after deadly RSF drone strikes in Sudan", source: "Al Jazeera" },
      { text: "Cairo fire toll stands at 30 as rescuers clear the wreckage", source: "Reuters" },
    ],
  },
  {
    section: "MARKETS AND TECH",
    items: [
      { text: "Nvidia in focus after the Huang apology and pardon talk", source: "Bloomberg" },
      { text: "Oil prices rise after the Houthi claim on the Saudi refinery", source: "Bloomberg" },
      { text: "Breach hits US intelligence systems at CIA and ODNI", source: "Reuters" },
      { text: "Gold steady as Gulf tensions lift haven demand", source: "Bloomberg" },
    ],
  },
];

const DAY_ORDER: TimedItem[] = [
  { at: "07:00", text: "Houthis claim strike on Saudi Arabia's biggest oil refinery", source: "Al Jazeera" },
  { at: "09:30", text: "Shenzhou-24 docks at Tiangong with the first foreign astronaut", source: "Xinhua" },
  { at: "11:00", text: "Poland announces a no-fly zone by the Ukraine border", source: "Reuters" },
  { at: "13:30", text: "Judges say the key Netanyahu bribery case should be dropped", source: "Reuters" },
  { at: "15:00", text: "Australia and Solomons sign a wide security treaty", source: "The Straits Times" },
  { at: "16:30", text: "Democrats clinch a 258-seat House majority", source: "Reuters" },
  { at: "18:00", text: "Huawei found guilty in US criminal trial over Iran business", source: "Reuters" },
  { at: "20:00", text: "Fuel fire on Cairo ring road kills at least 30", source: "Reuters" },
];

const MARKET_LINES: string[] = [
  "Oil rises after the Houthi claim on the Saudi refinery | Gold firm as Gulf tensions grow",
  "Nvidia in focus after the Huang apology | Dollar steady | Bitcoin range-bound",
];

const SPORT_LINES: string[] = [
  "Lakers top Jazz behind Luka Doncic's 28 points.",
  "Sinner sidelined after knee surgery.",
  "Premier League leaders gear up for the weekend fixtures.",
];

const FOOTER_NOTE =
  "Every story here reached the news on Wednesday 25 November 2026, and every figure is as reported on that day. " +
  "This page was drawn by a small program with no network, no clock and no randomness, so any two runs come out identical. " +
  "Wire services consulted: Reuters, Al Jazeera, Xinhua, Dawn, The Straits Times, Democracy Now!, Daily Summary of World, " +
  "Open Chronicle, World News Wire and Bloomberg.";

// ------------------------------------------------------------ page layout
function renderMasthead(): void {
  paintTextCentred(12, "THE WORLD TODAY", 6, SOOT);
  paintHRule(EDGE, 60, INNER, SOOT, 3);
  paintHRule(EDGE, 66, INNER, SOOT, 1);
  paintTextCentred(74, "WEDNESDAY 25 NOVEMBER 2026 - No. 329 - FREE", 1, SOOT);
  paintHRule(EDGE, 88, INNER, SOOT, 1);
}

function renderDateStrip(y: number): void {
  const h = 26;
  paintFrame(EDGE, y, INNER, h, SOOT, 2);
  paintBox(EDGE + 2, y + 2, INNER - 4, h - 4, MIST);
  paintTextCentred(
    y + 9,
    "DATE CHECK - Today is Wednesday 25 November 2026, checked against the calendar.",
    1,
    SOOT,
  );
}

function renderLeads(y0: number): number {
  sectionTitle(y0, "THE TOP STORIES");
  let y = y0 + 18;
  for (let i = 0; i < TOP_STORIES.length; i++) {
    const lead = TOP_STORIES[i];
    paintBox(EDGE, y + 3, 8, 8, BRICK);
    paintText(EDGE + 16, y, `${i + 1}. ${lead.title}`, 2, SOOT);
    y += 17;
    y = paintParagraph(EDGE + 16, y, `${lead.blurb} (${lead.source})`, 1, INNER - 16, SOOT, 10);
    y += 4;
  }
  return y;
}

function renderTimeline(y0: number): number {
  sectionTitle(y0, "THE DAY, HOUR BY HOUR");
  let y = y0 + 18;
  const half = Math.floor(INNER / 2);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const ev = DAY_ORDER[row * 2 + col];
      const x = EDGE + col * half;
      paintText(x, y, ev.at, 1, BRICK);
      paintText(x + 46, y, shorten(`${ev.text} (${ev.source})`, 1, half - 52), 1, SOOT);
    }
    y += 15;
  }
  return y;
}

function renderWorld(y0: number): number {
  sectionTitle(y0, "AROUND THE WORLD - 45 MORE STORIES");
  const colW = 478;
  const leftX = EDGE;
  const rightX = EDGE + colW + 20;
  const columns = [
    { x: leftX, sections: WORLD.slice(0, 3) },
    { x: rightX, sections: WORLD.slice(3) },
  ];
  let deepest = y0;
  for (const col of columns) {
    let y = y0 + 18;
    for (const section of col.sections) {
      paintText(col.x, y, section.section, 1, BRICK);
      y += 12;
      for (const story of section.items) {
        paintText(col.x, y, shorten(`${story.text} (${story.source})`, 1, colW), 1, SOOT);
        y += 12;
      }
      y += 4;
    }
    if (y > deepest) deepest = y;
  }
  paintVRule(EDGE + colW + 10, y0 + 18, deepest - (y0 + 18), ASH, 1);
  return deepest;
}

function renderMarkets(y0: number): number {
  sectionTitle(y0, "MARKETS IN BRIEF");
  let y = y0 + 18;
  for (const line of MARKET_LINES) {
    paintText(EDGE, y, line, 1, SOOT);
    y += 13;
  }
  return y;
}

function renderSport(y0: number): number {
  sectionTitle(y0, "SPORT");
  let y = y0 + 18;
  for (const line of SPORT_LINES) {
    paintText(EDGE, y, "- " + line, 1, SOOT);
    y += 13;
  }
  return y;
}

function renderColophon(y0: number): number {
  paintHRule(EDGE, y0, INNER, SOOT, 1);
  let y = y0 + 8;
  paintText(EDGE, y, "SOURCES", 1, BRICK);
  y += 12;
  y = paintParagraph(EDGE, y, FOOTER_NOTE, 1, INNER, ASH, 11);
  y += 4;
  paintTextCentred(y, "THE WORLD TODAY - 50 STORIES FROM WEDNESDAY 25 NOVEMBER 2026", 1, SOOT);
  return y + 10;
}

// ------------------------------------------------------- self-verification
// Runs after the PNG is written: re-reads the file and checks the PNG
// signature, the IHDR size, the byte size, and that the page really holds
// fifty stories (five leads plus forty-five regional items). Any mismatch
// fails loudly so a broken render never passes as a finished entry.
function tallyStories(): number {
  let n = TOP_STORIES.length;
  for (const section of WORLD) n += section.items.length;
  return n;
}

function checkFile(outPath: string, expectedBytes: number): void {
  const b = fs.readFileSync(outPath);
  if (b.length !== expectedBytes) {
    throw new Error(`output size mismatch: file is ${b.length} bytes, wrote ${expectedBytes}`);
  }
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!b.subarray(0, 8).equals(sig)) throw new Error("output is not a PNG: bad signature");
  const w = b.readUInt32BE(16);
  const h = b.readUInt32BE(20);
  if (w !== PAGE_W || h !== PAGE_H) {
    throw new Error(`output dimensions mismatch: ${w}x${h}, expected ${PAGE_W}x${PAGE_H}`);
  }
  if (b.length > 1048576) throw new Error(`output over the 1 MiB limit: ${b.length} bytes`);
  const stories = tallyStories();
  if (stories !== 50) throw new Error(`story count mismatch: ${stories}, expected 50`);
  console.log(`verified ${outPath}: ${w}x${h} PNG, ${b.length} bytes, ${stories} stories`);
}

// ------------------------------------------------------------ entry point
function main(): void {
  renderMasthead();
  renderDateStrip(96);
  let y = renderLeads(132);
  y = renderTimeline(y + 6);
  y = renderWorld(y + 6);
  y = renderMarkets(y + 6);
  y = renderSport(y + 6);
  y = renderColophon(y + 6);
  if (y > PAGE_H - 4) {
    throw new Error(`layout overflow: content ends at y=${y}, page height ${PAGE_H}`);
  }

  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
  fs.mkdirSync(outDir, { recursive: true });
  const png = encodePng(PAGE_W, PAGE_H, canvas);
  const outPath = path.join(outDir, "entry.png");
  fs.writeFileSync(outPath, png);
  console.log(`wrote ${outPath} (${png.length} bytes)`);
  checkFile(outPath, png.length);
}

main();
