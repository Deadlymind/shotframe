# ShotFrame

**Live site: [shotframe.deadlymind.com](https://shotframe.deadlymind.com)**

A free screenshot beautifier and annotator that runs entirely in the browser. There is no backend, database, authentication or paid API: screenshots are styled, annotated and exported on the user's device.

## Two designs

Two designs of this app live at the same address: the classic one, which visitors see first, and the new one. The button in the header changes between them, and a cookie remembers the choice. This branch holds the classic design; the new one is in the branch [`new-design`](https://github.com/Deadlymind/shotframe/tree/new-design). `.github/workflows/publish.yml` builds both and publishes them together, and `src/design/` explains how the change works.

## Features

- **Add a screenshot**: paste it (Ctrl+V), drag and drop it or browse for it. Replacing the screenshot keeps the styling and the annotations.
- **Backgrounds**: solid colour, 24 gradients (plus a custom two-colour gradient with an angle), 12 mesh gradients, 6 subtle patterns, your own image with blur and dim, or transparent.
- **Frames**: none, a browser window (light or dark, with an editable address bar), a desktop window with a title bar, and phone, tablet and laptop outlines. Every frame is drawn in code as a neutral shape, with no vendor artwork or logos.
- **Layout controls**: padding, inner inset, corner radius, shadow (presets or custom colour, opacity, blur and offset), border, scale, position, rotation and a 3D tilt with adjustable perspective.
- **Canvas size**: 16:9, 4:3, 3:2, 1:1, 4:5 and 9:16, common social post and cover sizes, a custom size, or "fit to image".
- **Annotations**: arrows, rectangles, ellipses, text labels, numbered step markers, a highlighter, and blur or pixelate regions. Select, move, resize, restyle, reorder and delete them, with the mouse, touch or the keyboard.
- **Real redaction**: blur and pixelate are computed from the screenshot's pixels and baked into the exported file. They are not an overlay that could be lifted off.
- **Caption and watermark**: an optional title above or below the screenshot and an optional small watermark text in a corner. Nothing is added unless you turn it on.
- **Undo and redo**: Ctrl+Z and Ctrl+Shift+Z (or Ctrl+Y), up to 120 steps.
- **Export**: PNG, JPEG or WebP at 1x, 2x or 3x, or copy the image to the clipboard. PNG and WebP keep a transparent background. The preview and the export come from the same renderer, so the file matches what you see.
- **Style presets**: eight built-in looks, plus your own saved in `localStorage`.
- **Sample screenshots**: three generated placeholders (a dashboard, a phone app and a code editor), drawn in code.
- **Pages and SEO**: landing page, FAQ (with FAQPage JSON-LD), privacy policy, light and dark mode, Open Graph image, `sitemap.xml`, `robots.txt` and a web manifest.

### Keyboard

| Keys                              | Action                                             |
| --------------------------------- | -------------------------------------------------- |
| `V` `A` `R` `O` `T` `N` `H` `B` `P` | Select, arrow, rectangle, ellipse, text, numbered step, highlighter, blur, pixelate |
| `Enter` (preview focused)         | Adds the current tool's annotation in the centre   |
| Arrow keys                        | Move the selected annotation (Shift for bigger steps) |
| `Alt` + arrow keys                | Resize the selected annotation                     |
| `Delete` / `Backspace`            | Delete the selected annotation                     |
| `Esc`                             | Deselect, or go back to the select tool            |
| `Ctrl+Z`, `Ctrl+Shift+Z` / `Ctrl+Y` | Undo, redo                                       |
| `Ctrl+D`                          | Duplicate the selected annotation                  |
| `Ctrl+S`, `Ctrl+Shift+C`          | Download the image, copy it to the clipboard       |
| `Ctrl+V`                          | Paste a screenshot                                 |

## Tech stack

Next.js 16 (App Router, static export) · TypeScript · Tailwind CSS v4 · shadcn/ui (Radix) · Canvas 2D · Lucide icons · next-themes · Sonner

## Getting started

Requirements: Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Try http://localhost:3000/editor/?sample=dashboard to load a sample screenshot (`mobile` and `code` also work).

### Scripts

| Script              | What it does                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `npm run dev`       | Starts the development server                                            |
| `npm run build`     | Builds the static site into `out/`, then runs `scripts/fix-export.mjs`   |
| `npm start`         | Serves `out/` locally (runs `npx serve`)                                 |
| `npm run lint`      | Runs ESLint                                                              |
| `npm run typecheck` | Generates route types and runs `tsc --noEmit`                            |
| `npm run check`     | Runs lint, type check and build together                                 |

`scripts/fix-export.mjs` runs after every build. On Windows the static export writes some route prefetch files into nested folders instead of dotted file names, which makes link prefetches return 404; the script renames them. It does nothing on other systems.

`node scripts/make-assets.mjs` regenerates the Open Graph image in `public/og.png`.

## Configuration

| Variable               | Purpose                                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SITE_URL` | Your production URL, for example `https://shotframe.example.com`. Used for canonical URLs, Open Graph, the sitemap and robots.txt. Defaults to `http://localhost:3000`. **Set it at build time.** |

```bash
NEXT_PUBLIC_SITE_URL=https://your-domain.com npm run build
```

On Windows PowerShell:

```powershell
$env:NEXT_PUBLIC_SITE_URL="https://your-domain.com"; npm run build
```

## Deployment

`next.config.ts` sets `output: "export"`, so `npm run build` produces a fully static site in `out/` that any static host can serve. The site uses trailing slashes (`/editor/` maps to `/editor/index.html`), so no rewrites are needed.

### Vercel

1. Import the repository in Vercel. The Next.js preset is detected automatically.
2. Add the `NEXT_PUBLIC_SITE_URL` environment variable.
3. Deploy. Vercel serves the static export.

### Netlify

- Build command: `npm run build`
- Publish directory: `out`
- Environment variable: `NEXT_PUBLIC_SITE_URL`

### Cloudflare Pages

- Framework preset: None
- Build command: `npm run build`
- Build output directory: `out`
- Environment variables: `NEXT_PUBLIC_SITE_URL`, and `NODE_VERSION=20` if needed

### GitHub Pages

Deploy the `out/` folder, for example with the `actions/upload-pages-artifact` and `actions/deploy-pages` actions after running `npm ci && npm run build`. Add an empty `out/.nojekyll` file so the `_next` folder is served.

The site expects to be served from the root of a domain (a custom domain or a `username.github.io` repository). To serve it from a project subpath such as `/shotframe`, add `basePath: "/shotframe"` to `next.config.ts`, include the subpath in `NEXT_PUBLIC_SITE_URL`, and update the absolute paths in `src/app/manifest.ts` and the sitemap link in `src/components/site/site-footer.tsx`.

### Any other static host (S3, nginx, Apache, …)

Upload the contents of `out/`. Serve `404.html` for unknown paths. For nginx:

```nginx
location / {
  try_files $uri $uri/ $uri.html =404;
}
error_page 404 /404.html;
```

## Project structure

```
src/
  app/
    (site)/               Landing page, FAQ and privacy (shared header and footer)
    editor/               The editor
    layout.tsx            Root layout, metadata, theme and toasts
    sitemap.ts, robots.ts, manifest.ts, icon.svg
  components/
    editor/               Preview stage, toolbar, side panels, export menu
    landing/              Landing page artwork
    site/                 Header, footer, logo, theme toggle
    ui/                   shadcn/ui components
  lib/
    shot/
      types.ts            The document model: canvas, background, frame, layout, annotations
      defaults.ts         Canvas sizes, shadow presets, default style
      geometry.ts         Layout maths and the perspective transform (and its inverse)
      render.ts           The one renderer used by both the preview and the export
      backgrounds.ts      Gradients, mesh gradients and patterns
      frames.ts           Browser, window, phone, tablet and laptop frames
      annotations.ts      Drawing, hit testing, moving and resizing annotations
      blur.ts             Blur and pixelate on pixel data
      export.ts           PNG, JPEG and WebP export, clipboard copy
      history.ts          Undo and redo
      presets.ts          Built-in presets and the saved ones in localStorage
      samples.ts          Generated sample screenshots
      image.ts            Loading and validating images
scripts/
  fix-export.mjs          Post-build fix for the static export on Windows
  make-assets.mjs         Generates public/og.png
public/og.png             Open Graph image
```

The whole composition is one plain `Doc` object. `renderScene(canvas, doc, assets, scale)` draws it at any scale, so the on-screen preview and a 3x export run the same code. Annotations are stored as fractions of the screenshot, which is why they survive swapping the image and changing the canvas size. With a 3D tilt the flat card is warped onto the canvas through a small triangle mesh, and the inverse of the same transform maps pointer positions back onto the screenshot.

## Privacy

Nothing a user opens is sent anywhere. The app is static HTML, CSS and JavaScript. Images are read with the browser File and Clipboard APIs and exports are generated as local downloads. The only things saved are the language, the light or dark theme and the style presets you save, all in `localStorage`. Presets hold settings only, never the screenshot or a background image. The one cookie there is remembers the design if you change it.

## Limitations

- Screenshots larger than 6000 pixels on the longer side are scaled down when they are opened, and files over 60 MB are refused.
- The canvas is limited to 4096 pixels per side, and an export to 64 megapixels. Download and copy are disabled for a scale that would go over the limit.
- Copy to clipboard needs a browser that supports writing images to the clipboard and a page served over HTTPS (or localhost). Where it is not available, use Download.
- Very strong 3D tilts soften the screenshot slightly, because the image is resampled.
- Text uses the fonts installed on the device, so a label can look slightly different on another computer. The exported image itself never changes.
- A custom background image is not stored in presets and has to be chosen again after a reload.
