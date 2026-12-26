# Tor Designs

A page layout studio in **one HTML file**, for comics, zines, magazines and anything else that's going to a printer. It works offline, it sends nothing anywhere, and it's free.

**[Open Tor Designs](https://consciousnode.github.io/Tor-Designs/)** · or [download `index.html`](https://github.com/ConsciousNode/Tor-Designs/raw/main/index.html) and double-click it. That's the whole program.

![A comic page being laid out in Tor Designs: a man with a fish's head shows his family a comic he's made, which is four pictures of himself](screen.png)

It was made as a Christmas present, so that somebody could stop paying rent on their tools. Now it's for everybody.

## What it does

- **Pages:** spreads, parent pages, margins, bleed, guides, snapping, and nine page sizes to start from.
- **Text:** frames that flow into each other, paragraph and character styles, proper line breaking with hyphenation, drop caps, tabs, tables, text on a path. Nine fonts are built in, and you can load your own.
- **Pictures:** PNG, JPEG and TIFF, including 1-bit line art. Your original files are kept, byte for byte.
- **Comics:** cut a page into panels, six kinds of speech balloon with tails you drag, balloons that join up, and a script box that turns `FROG (WHISPER): kek` into lettering.
- **Printing:** CMYK PDFs with trim and bleed, booklet order, and a check that warns you before the printer does.
- **IDML in and out**, which is the format InDesign uses to swap files with other programs. If something can't be saved to it, you're told before you save.
- **It looks after your work.** It autosaves as you go, and offers your page back if the browser dies. Its own `.tord` files are ordinary zips you can open without it ([how they're laid out](FORMAT.md)).

The tools and shortcuts are where a layout person's hands expect them. **Help** and **Shortcuts** are at the top right.

![The same page as it comes out for the printer](example/printed.jpg)

*"A Very Good Likeness", by Kehai. Lettered and laid out in Tor Designs. The file's in [`example/`](example/): press Open and pick it.*

## What hasn't been tried

Please don't bet a deadline on it until you've done a test run.

- **InDesign itself.** IDML files have been checked against real samples and in Scribus, never in InDesign.
- **A real print shop.** The PDFs pass our own checks. That isn't a certificate.
- **Safari on a Mac.** Its engine, WebKit, passes on Linux.
- Tables, text on a path, parent page overrides and PNG export run without falling over, but nobody has checked closely that they're *right*.

Known gaps: you can't place a PDF on a page or export just some of the pages, colour conversion is simple (no ICC profiles), and it wants a computer, not a phone. If two tabs are open they share one autosave, so save properly.

**If you try any of those, [tell us how it went](https://github.com/ConsciousNode/Tor-Designs/issues).** Bad news is very welcome.

## How it was made

Kehai Interim wrote a [spec](spec/) and locked what would count as passing before anything was built. **Gemini Neon** built it in two rounds, from that spec and public documentation, without looking at any other layout program's code. Both deliveries are here [exactly as they arrived](deliveries/), and so are their [report cards](grades/).

They're worth a read. Round one passed all 19 of our tests, and seven of its tools turned out to draw a rectangle. Round two passed as well, and its Save button crashed. So the last stretch was done by hand: [sixteen patches](PATCHES.md), the newest of them found by sitting down and making the comic above.

| Folder | What's in it |
|---|---|
| `index.html` | The program, v1.2.1 |
| `src/`, `build.py` | Its source, and the script that puts it together |
| `tests/` | `run_tests.py` is Neon's suite: 31 pass, 2 skipped. `browsers.py` drives the real program by mouse and keyboard in Chromium, Firefox and WebKit: 15 of 15 in each |
| `spec/` | What the builder was sent, with personal details taken out |
| `deliveries/`, `grades/` | Each round as delivered, and how it did. The grading scripts are as they were run, so their paths won't suit your computer |

## Credits

The fonts are Comic Neue, EB Garamond and Work Sans, all under the SIL Open Font License. Hyphenation patterns are from TeX. Every borrowed piece is listed in [`LIFTS.md`](LIFTS.md). The sample IDML files in `spec/idml` come from the test suite of [SimpleIDML](https://github.com/Starou/SimpleIDML), under its BSD licence.

InDesign is Adobe's trademark. This has nothing to do with Adobe, or with the Tor network, though it *is* very private: it never goes online at all.

MIT · [ConsciousNode SoftWorks](https://consciousnode.github.io) · Christmas 2026
