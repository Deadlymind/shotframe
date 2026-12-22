export type Question = { q: string; a: string };
export type Topic = { id: string; title: string; entries: Question[] };

export const topics: Topic[] = [
  {
    id: "start",
    title: "Getting started",
    entries: [
      {
        q: "Is ShotFrame really free?",
        a: "Yes. You can export as many images as you like without an account. Watermarks are off by default. If you add one, you can edit its text.",
      },
      {
        q: "Are my screenshots uploaded anywhere?",
        a: "No. Screenshots are decoded, styled and exported by your own browser. There is no server that receives images, no database and no analytics. Once the editor has loaded you can go offline and keep working.",
      },
      {
        q: "How do I add a screenshot?",
        a: "Press Ctrl+V (⌘V on a Mac) to paste one from the clipboard, drop image files or a whole folder anywhere on the editor, or choose Add screenshots. PNG, JPEG, WebP, GIF, BMP, AVIF and SVG files work. To swap a picture and keep everything drawn on it, use Replace instead.",
      },
      {
        q: "Can I give many screenshots the same look?",
        a: "Yes. Add up to 60 screenshots. They share one look, and each keeps its own crop and marks. Export then writes all of them into one ZIP file, in the format and scale you chose.",
      },
      {
        q: "Can I get one picture in several sizes?",
        a: "Yes. Under Export, tick the social sizes you need and download them together as a ZIP file. The frame, the backdrop and the caption are laid out again for each size, not stretched or cut.",
      },
    ],
  },
  {
    id: "look",
    title: "Frames, backdrops and sizes",
    entries: [
      {
        q: "Which frames are included?",
        a: "A picture frame with a mat in any colour, a browser window with an address bar you can edit, a desktop window with a title bar, and phone, tablet and laptop outlines in a light and a dark version. They are drawn by ShotFrame as neutral shapes and are not copies of any manufacturer's hardware or software design.",
      },
      {
        q: "Where do the suggested backdrops come from?",
        a: "From your screenshot. ShotFrame counts its colours on your device, finds the main ones and mixes five backdrops from them: the accent in a light tone, a dark tone, a blend, the opposite colour and a dotted one. They stay clear of the colour at the edge of the screenshot, so the picture never melts into them.",
      },
      {
        q: "What does \"Fit to image\" do?",
        a: "It sizes the canvas around the screenshot instead of fitting the screenshot into a fixed canvas. The screenshot keeps its original resolution, and the margin decides how much of the backdrop shows around it. Only a picture larger than browsers can write is drawn smaller, and the editor then shows the percentage next to its size.",
      },
      {
        q: "Where are my own looks kept?",
        a: "In this browser, on this device. A saved look holds the backdrop, frame, shadow, sizes, the frame's address and title, and the watermark text. Pictures, marks and captions are not part of it.",
      },
    ],
  },
  {
    id: "export",
    title: "Exporting",
    entries: [
      {
        q: "Will the exported image look exactly like the preview?",
        a: "Yes. The preview and the export are drawn by the same code; the export simply runs it at a higher resolution. What you see is what is written to the file, including blurred and pixelated regions.",
      },
      {
        q: "What do the 1x, 2x and 3x export scales mean?",
        a: "They multiply the canvas size. A 1920 × 1080 canvas exports at 1920 × 1080 at 1x, 3840 × 2160 at 2x and 5760 × 3240 at 3x. Use 2x for sharp results on high-density screens. Backgrounds, frames, text and annotations are redrawn at the larger size, so they stay crisp; the screenshot itself can only be as sharp as the original you added.",
      },
      {
        q: "Can I export with a transparent background?",
        a: "Yes. Choose None as the backdrop and export as PNG or WebP. The screenshot keeps its rounded corners, frame and shadow on a transparent canvas. JPEG cannot store transparency, so it is filled with white.",
      },
      {
        q: "Why does copying the image not work in my browser?",
        a: "Copying images needs a secure (https) page and, in some browsers, a permission. If your browser does not support it, download the file instead. The copied image is always a PNG.",
      },
      {
        q: "How large can the canvas and the export be?",
        a: "A custom canvas can be up to 4096 pixels on each side, and exports are limited to about 64 megapixels so they stay inside browser canvas limits. Screenshots with more than 40 megapixels are scaled down when you add them, and a message tells you the new size.",
      },
    ],
  },
  {
    id: "keep",
    title: "Hidden areas and saved work",
    entries: [
      {
        q: "Is a hidden area really gone from the export?",
        a: "Yes, the exported image has new pixels in that place and the original ones are not in the file. Nothing you put on top brings them back: a lens or a blur only ever sees what is left. But the shapes of blurred or pixelated letters can sometimes still be guessed. For passwords, keys and names use Cover, which paints one solid colour. The filling of a rectangle is translucent and hides nothing.",
      },
      {
        q: "How do I hide something very small?",
        a: "Look closer first: press the plus key, use the buttons below the picture, turn the mouse wheel while you hold Ctrl, or spread two fingers. Then drag over the words. Press 0 to see the whole picture again. How close you look changes nothing in the exported file.",
      },
      {
        q: "What happens to my work when I close the tab?",
        a: "Your browser keeps it on this device: the screenshots, the look and all marks. The editor opens with it the next time. You can also save it as a project file, or delete it on the privacy page. Undo reaches back 120 steps, until you close the tab.",
      },
      {
        q: "What is in a project file?",
        a: "Everything needed to go on working: the look, the marks and the original pictures. That includes the parts you have hidden or cropped away, so share exported images, not project files. If somebody else needs the project itself, choose Save without hidden areas: they are gone from that file for good. A project file ends in .shotframe and is an ordinary ZIP file inside.",
      },
    ],
  },
];
