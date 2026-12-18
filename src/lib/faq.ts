export const faqs: { q: string; a: string }[] = [
  {
    q: "Is ShotFrame really free?",
    a: "Yes. ShotFrame is free to use with no account, no export limit and no forced watermark. The watermark option is off by default and only adds text that you type yourself.",
  },
  {
    q: "Are my screenshots uploaded anywhere?",
    a: "No. Screenshots are decoded, styled and exported by your own browser. There is no server that receives images, no database and no analytics. Once the editor has loaded you can go offline and keep working.",
  },
  {
    q: "How do I add a screenshot?",
    a: "Press Ctrl+V (⌘V on a Mac) to paste one from the clipboard, drop an image file anywhere on the editor, or use the Add image button. PNG, JPEG, WebP, GIF, BMP, AVIF and SVG files work. Replacing the screenshot keeps your background, frame, annotations and every other setting.",
  },
  {
    q: "Will the exported image look exactly like the preview?",
    a: "Yes. The preview and the export are drawn by the same code; the export simply runs it at a higher resolution. What you see is what is written to the file, including blurred and pixelated regions.",
  },
  {
    q: "What do the 1x, 2x and 3x export scales mean?",
    a: "They multiply the canvas size. A 1920 × 1080 canvas exports at 1920 × 1080 at 1x, 3840 × 2160 at 2x and 5760 × 3240 at 3x. Use 2x for sharp results on high-density screens. Backgrounds, frames, text and annotations are redrawn at the larger size, so they stay crisp; the screenshot itself can only be as sharp as the original you added.",
  },
  {
    q: "Is a blurred or pixelated area really hidden in the export?",
    a: "Yes. Blur and pixelate replace the pixels of the screenshot inside the region before anything is exported; they are not a see-through layer on top, and the original pixels are not stored in the file. For passwords, keys and other secrets, prefer pixelate with a large block size, or a filled rectangle, because a light blur of large text can still be guessed.",
  },
  {
    q: "Can I export with a transparent background?",
    a: "Yes. Choose None as the background and export as PNG or WebP. The screenshot keeps its rounded corners, frame and shadow on a transparent canvas. JPEG cannot store transparency, so it is filled with white.",
  },
  {
    q: "Which frames are included?",
    a: "A browser window with an address bar you can edit, a desktop window with a title bar, and phone, tablet and laptop outlines, each in a light and a dark version. They are drawn by ShotFrame as neutral shapes and are not copies of any manufacturer's hardware or software design.",
  },
  {
    q: "What does \"Fit to image\" do?",
    a: "It sizes the canvas around the screenshot instead of fitting the screenshot into a fixed canvas. The screenshot is kept at its original resolution and the padding setting decides how much background surrounds it.",
  },
  {
    q: "How do undo and redo work?",
    a: "Every change to the design or the annotations can be undone with Ctrl+Z and redone with Ctrl+Shift+Z or Ctrl+Y, or with the buttons above the preview. Dragging a slider or an annotation counts as one step. The last 120 steps are kept until you close the tab.",
  },
  {
    q: "Where are my presets saved?",
    a: "In your browser's local storage, on this device only. A preset stores the canvas size, background, frame, spacing, 3D, shadow, border and text styling, but never the screenshot or its annotations. Clearing the site's data in your browser removes them.",
  },
  {
    q: "Why does copying the image not work in my browser?",
    a: "Copying images needs the Clipboard API, a secure (https) page and, in some browsers, a permission prompt. If your browser does not support it, use Download instead. The copied image is always a PNG.",
  },
  {
    q: "How large can the canvas and the export be?",
    a: "A custom canvas can be up to 4096 pixels on each side, and exports are limited to about 64 megapixels so they stay inside browser canvas limits. Screenshots larger than 6000 pixels on a side are scaled down when you add them.",
  },
];
