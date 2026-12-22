![ShotFrame: a screenshot in a white picture frame on a periwinkle wall, with eight other looks below it](.github/screenshot.jpg)

# ShotFrame

**[shotframe.deadlymind.com](https://shotframe.deadlymind.com)**

A framing shop for screenshots. Hang a plain screenshot on a painted wall, try frames on it, draw what matters, cover what is private, and save it in every size you need. Everything happens in the browser: there is no server, no account and no upload.

## What it does

**Frames and walls**

- Picture frames with a mat in eight paints or your own colour, a browser window with an editable address, a desktop window, a phone, a tablet and a laptop. All are drawn in code, without logos.
- Twelve built-in looks, and your own looks saved in the browser.
- Backdrops: five mixed from the colours of your screenshot, solid colours, 24 gradients, 12 mesh gradients, 6 patterns, your own image with blur and dim, or none.
- Margin, corners, mat, border, six shadows and one to set yourself, eight ways to hang the picture, and a 3D tilt.
- An optional title with a second line, and an optional watermark. Neither is added unless you turn it on.

**Marks**

- Arrows, rectangles, ellipses, labels, numbered steps, a highlighter, a spotlight that darkens the rest, and a magnifier that enlarges a detail.
- Blur, pixelate or cover what is private. The exported file has new pixels there. The home page proves it: it writes a real PNG, opens it again and counts what is left of the letters.
- Zoom in with Ctrl and the mouse wheel, the keys or two fingers, to cover a single word exactly.
- Crop, and plain borders trimmed automatically. The rest is only put aside, and marks stay on their spot.

**Many at once**

- Up to 60 screenshots, or a dropped folder of them, share one look. Each keeps its own crop and marks, and all are saved as one ZIP.
- Tick several sizes (link preview, story, square post, thumbnail, banner and more) and export them together.
- PNG, JPEG or WebP at 1x, 2x or 3x, or copied to the clipboard, or handed to another [Loadout](https://loadout.deadlymind.com) app.

**Nothing gets lost**

- The work is kept in the browser, and 120 steps can be undone. With two tabs open, neither writes over the other: the editor offers the other version on the next visits.
- A project file holds the screenshots, crops, marks and look, to go on elsewhere. It can also be saved without the hidden areas, to pass it on.
- Every tool works with the mouse, with fingers and with the keyboard. Press `?` for the shortcuts and Ctrl+K for all commands.
- 20 languages, light and dark, and it works offline once it has been opened.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and this new one. The button in the header changes between them, and a cookie remembers the choice. The branch `new-design` holds the finished state of the new design, [`main`](https://github.com/Deadlymind/shotframe/tree/main) the classic one. `.github/workflows/publish.yml` on `main` builds both and publishes them together, and `src/design/` explains how the change works.

## Privacy

Screenshots never leave the device. They are read with the File and Clipboard APIs, drawn on a canvas and saved as a download. The draft, your own looks, the language and the theme are kept in this browser, and the privacy page has a button that clears the saved work. The one cookie there is remembers the design if you change it. A project file and the draft hold the original screenshots, with everything that is hidden in the export.

## How it is built

Next.js 16 as a static export, React 19, TypeScript, Canvas 2D and plain CSS. There is no component library and no image library.

- **One renderer.** `renderScene(canvas, doc, assets, scale)` draws the wall, the thumbnails on the shelf, the pictures on the home page and the exported files. A preview cannot differ from its file.
- **Places are fractions.** Marks are stored relative to the screenshot. They stay in place when the canvas, the frame or the crop changes, and `remapAnnotations` moves them when a crop does.
- **Tilt.** The flat card is warped through a small mesh of triangles. The inverse of the same matrix maps a pointer back to the screenshot, so marks can be drawn on a tilted picture.
- **Colours.** `measurePalette` counts the colours of the screenshot in OKLab, and `suggestBackdrops` mixes five backdrops that keep enough contrast to it.
- **Redaction.** `hiddenCopy` makes a copy of the screenshot in which the hidden pixels no longer exist, and everything else is drawn from that copy: the frame, the magnifier, the spotlight, the small prints, the crop view and the file. Covers go in first and last, and blur and pixelation are computed from the copy as it stands, so no order of marks can bring anything back.
- **ZIP and project files.** `zip.ts` reads and writes ZIP files without a dependency. A project is a ZIP with the original images and one JSON file, which is checked field by field when it is opened.
- **The wall.** The workspace takes the average colour of the backdrop and picks ink or chalk for the text on it, whichever is easier to read.

```
src/
  app/                 Pages: home, editor, FAQ, privacy
  components/
    home/              The painted wall, mixed colours, redaction, contact sheet
    editor/            The room: stage, tools, shelf, placard, board, export
    picture/           Canvases that draw a document at the size of their box
    site/              Header, footer, sheets, saved work
  lib/
    bench.ts           The screenshots in the work and what undo reaches
    draft.ts, kept.ts  What is kept between visits, also with two tabs open
    shot/              The engine: types, layout, frames, backdrops, marks,
                       redaction, palette, crop, export, ZIP, projects
  kit/                 Parts shared by all Loadout apps
e2e/                   Browser tests, and the pictures that stand in until the
                       browser has drawn its own (first.spec.ts)
```

## Development

Node.js 22 or newer.

```bash
npm ci
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test           # unit tests of the engine
npm run build      # static site in out/
npm run e2e        # browser tests against out/
```

`/editor/?sample=dashboard`, `mobile` or `code` opens the editor with a made-up screenshot. Set `NEXT_PUBLIC_SITE_URL` when you build for another address. `out/` can be served by any static host from the root of a domain.

## Limits

- Screenshots with more than 40 megapixels are scaled down when they are opened, whatever their shape. Files over 60 MB are refused.
- A canvas of your own has up to 4096 pixels on each side, and an export up to 64 megapixels. "Fit to image" keeps the original resolution up to that limit and shows the percentage beyond it.
- Labels use the fonts of the device, except for the wide title font. Text can look slightly different on another computer. The exported picture never changes.
- Copying a picture needs a browser that can write images to the clipboard.
