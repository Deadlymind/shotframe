"use client";
import { ImagePlus, Trash2 } from "lucide-react";
import { type FormEvent, useDeferredValue, useMemo, useState } from "react";
import { Scene } from "@/components/picture/scene";
import { t } from "@/i18n";
import { toast } from "@/kit";
import { IMAGE_ACCEPT } from "@/lib/pictures";
import { gradientPresets, meshPresets, patternPresets, solidSwatches } from "@/lib/shot/backgrounds";
import { applyStyle, defaultLook, defaultStyle, newId, shadowPresets, styleOf, withFrame } from "@/lib/shot/defaults";
import { wornLook } from "@/lib/shot/describe";
import { frameOptions, framePaints } from "@/lib/shot/frames";
import { measurePalette } from "@/lib/shot/image";
import { hasBackdrop, suggestBackdrops } from "@/lib/shot/palette";
import { builtInPresets, loadUserPresets } from "@/lib/shot/presets";
import type { Background, BackgroundKind, FrameKind, Look, ShadowPresetId, StylePreset } from "@/lib/shot/types";
import { Check, Colour, Range, Segments, Words } from "./controls";
import { useDesk } from "./desk";
import { Corner, Item, Paint, printOf, Row } from "./prints";
import { useFilePicker } from "./use-file-picker";

/* Looks */

const sameCanvas = (a: Look["canvas"], b: Look["canvas"]) => a.mode === b.mode && (a.mode === "fit" || (a.width === b.width && a.height === b.height));

/**
 * Puts on a look. A built-in one leaves the canvas alone once somebody has chosen a size by hand: trying on
 * frames must not undo that choice.
 */
export function wearing(look: Look, preset: StylePreset, own: readonly StylePreset[]): Look {
  const next = applyStyle(look, preset.style, preset.builtIn ?? false);
  const worn = wornLook(look, [...own, ...builtInPresets]);
  const byHand = !sameCanvas(look.canvas, (worn?.style ?? defaultStyle).canvas) && !sameCanvas(look.canvas, defaultStyle.canvas);
  return preset.builtIn && byHand ? { ...next, canvas: look.canvas } : next;
}

export function LookShelf() {
  const { look, looks, small, edit } = useDesk();
  const worn = useMemo(() => wornLook(look, [...looks, ...builtInPresets]), [look, looks]);
  const print = useMemo(() => {
    const plain = defaultLook();
    return new Map([...looks, ...builtInPresets].map((preset) => [preset.id, printOf(applyStyle(plain, preset.style, true))]));
  }, [looks]);
  const items = (presets: readonly StylePreset[]) =>
    presets.map((preset) => (
      <Item key={preset.id} row="look" name={preset.name} own={!preset.builtIn} checked={worn?.id === preset.id} onPick={() => edit((bench) => ({ ...bench, look: wearing(bench.look, preset, looks) }))}>
        <Scene doc={print.get(preset.id) ?? null} assets={small} />
      </Item>
    ));
  return (
    <>
      {looks.length ? <Row name="Your own looks">{items(looks)}</Row> : null}
      <Row name="Built-in looks">{items(builtInPresets)}</Row>
    </>
  );
}

export function LookDetails() {
  const { look, looks, keepLooks, edit } = useDesk();
  const [name, setName] = useState("");
  const worn = wornLook(look, [...looks, ...builtInPresets]);
  const keep = (event: FormEvent) => {
    event.preventDefault();
    const title = name.trim() || t("My look");
    // Another tab may have saved one in the meantime.
    const others = loadUserPresets();
    if (!keepLooks([...others, { id: newId(), name: title, style: styleOf(look) }].slice(-60))) return;
    setName("");
    toast.success(t("Saved “{name}” on this device", { name: title }));
  };
  const drop = (preset: StylePreset) => {
    const before = loadUserPresets();
    if (!keepLooks(before.filter(({ id }) => id !== preset.id))) return;
    toast.success(t("Deleted “{name}”", { name: preset.name }), { action: { label: "Undo", onClick: () => keepLooks(before) } });
  };
  return (
    <>
      <p>A look is everything around your screenshot: the backdrop, the frame, the shadow and the canvas. All screenshots on the bench share it.</p>
      <form className="keep" onSubmit={keep}>
        <Words label="Name of your own look" value={name} limit={40} placeholder="My look" onChange={setName} />
        <button type="submit" className="btn">
          Save this look
        </button>
      </form>
      {looks.length ? (
        <ul className="own-looks" aria-label="Your own looks">
          {looks.map((preset) => (
            <li key={preset.id} data-user-content="">
              <span>{preset.name}</span>
              <button type="button" className="icon-button" aria-label={t("Delete {label}", { label: preset.name })} onClick={() => drop(preset)}>
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {worn?.id === "gallery" ? null : (
        <button type="button" className="text-button" onClick={() => edit((bench) => ({ ...bench, look: { ...applyStyle(bench.look, defaultStyle, true), canvas: bench.look.canvas } }))}>
          Back to the first look
        </button>
      )}
    </>
  );
}

/* Backdrops */

const kinds: { id: BackgroundKind; name: string }[] = [
  { id: "solid", name: "Solid" },
  { id: "gradient", name: "Gradient" },
  { id: "mesh", name: "Mesh" },
  { id: "pattern", name: "Pattern" },
  { id: "image", name: "Image" },
  { id: "transparent", name: "None" },
];
const sameColors = (a: readonly string[], b: readonly string[]) => a.join().toLowerCase() === b.join().toLowerCase();

export function BackdropShelf() {
  const { look, small, dress } = useDesk();
  const { image } = small;
  const bg = look.background;
  const paints = useMemo(() => (image ? suggestBackdrops(measurePalette(image), image.edgeColor) : []), [image]);
  const mixed = useMemo(() => paints.map((paint) => ({ paint, background: { ...defaultStyle.background, ...paint.background } })), [paints]);
  const chosen = mixed.find(({ paint }) => hasBackdrop(bg, paint));
  const options = useMemo<{ id: string; name: string; background: Background }[]>(() => {
    const base = defaultStyle.background;
    switch (bg.kind) {
      case "solid":
        return solidSwatches.map((color) => ({ id: color, name: color, background: { ...base, color } }));
      case "gradient":
        return gradientPresets.map(({ id, name, stops, angle }) => ({ id, name, background: { ...base, kind: "gradient", gradient: { stops, angle } } }));
      case "mesh":
        return meshPresets.map(({ id, name }) => ({ id, name, background: { ...base, kind: "mesh", meshId: id } }));
      case "pattern":
        return patternPresets.map(({ id, name }) => ({ id, name, background: { ...base, kind: "pattern", pattern: { ...bg.pattern, id } } }));
      default:
        return [];
    }
  }, [bg.kind, bg.pattern]);
  const isOn = (option: Background): boolean => {
    if (option.kind === "solid") return bg.color.toLowerCase() === option.color;
    if (option.kind === "gradient") return sameColors(bg.gradient.stops, option.gradient.stops);
    return option.kind === "mesh" ? bg.meshId === option.meshId : bg.pattern.id === option.pattern.id;
  };
  const put = (option: Background) => {
    if (option.kind === "solid") dress("background", { color: option.color });
    else if (option.kind === "gradient") dress("background", { gradient: { stops: [...option.gradient.stops], angle: option.gradient.angle } });
    else if (option.kind === "mesh") dress("background", { meshId: option.meshId });
    else dress("background", { pattern: option.pattern });
  };
  return (
    <>
      <Row name="Mixed from your screenshot">
        {mixed.map(({ paint, background }) => (
          <Item key={paint.id} row="mixed" name={paint.name} className="paint" checked={chosen?.paint === paint} onPick={() => dress("background", paint.background)}>
            <Paint background={background} />
          </Item>
        ))}
      </Row>
      {options.length ? (
        <Row name={kinds.find(({ id }) => id === bg.kind)?.name ?? ""} rows={2}>
          {options.map(({ id, name, background }) => (
            <Item key={id} row="paint" name={name} own={bg.kind === "solid"} small className="paint" checked={isOn(background) && !chosen} onPick={() => put(background)}>
              <Paint background={background} />
            </Item>
          ))}
        </Row>
      ) : null}
    </>
  );
}

export function BackdropDetails() {
  const { look, bench, dress, setBackdrop, removeBackdrop } = useDesk();
  const bg = look.background;
  const picker = useFilePicker(IMAGE_ACCEPT, (file) => void setBackdrop(file));
  const { stops, angle } = bg.gradient;
  const { backdrop } = bench;
  return (
    <>
      <Segments label="Background type" bare value={bg.kind} options={kinds} onChange={(kind) => dress("background", { kind })} />
      {bg.kind === "solid" ? <Colour label="Colour" value={bg.color} onChange={(color) => dress("background", { color }, "backdrop colour")} /> : null}
      {bg.kind === "gradient" ? (
        <>
          <Range label="Angle" value={angle} min={0} max={360} step={5} unit="°" onChange={(next) => dress("background", { gradient: { stops, angle: next } }, "backdrop angle")} />
          {stops.map((stop, i) => (
            <Colour
              key={i}
              label={["First colour", "Second colour", "Third colour"][i] ?? "Colour"}
              value={stop}
              onChange={(color) => dress("background", { gradient: { stops: stops.map((one, j) => (j === i ? color : one)), angle } }, `backdrop stop ${i}`)}
            />
          ))}
          <button type="button" className="text-button" onClick={() => dress("background", { gradient: { stops: stops.length > 2 ? stops.slice(0, 2) : [...stops, "#ffffff"], angle } })}>
            {stops.length > 2 ? "Use 2 colours" : "Add a colour"}
          </button>
        </>
      ) : null}
      {bg.kind === "pattern" ? (
        <>
          <Colour label="Base" value={bg.pattern.bg} onChange={(color) => dress("background", { pattern: { ...bg.pattern, bg: color } }, "backdrop base")} />
          <Colour label="Marks" value={bg.pattern.fg} onChange={(color) => dress("background", { pattern: { ...bg.pattern, fg: color } }, "backdrop marks")} />
          <Range label="Size" value={bg.pattern.scale} min={40} max={300} step={5} unit="%" onChange={(scale) => dress("background", { pattern: { ...bg.pattern, scale } }, "backdrop size")} />
        </>
      ) : null}
      {bg.kind === "image" ? (
        <>
          <button type="button" className="btn" onClick={picker.pick}>
            <ImagePlus size={20} aria-hidden="true" />
            <span>{backdrop ? "Replace image" : "Choose an image"}</span>
          </button>
          {backdrop ? (
            <button type="button" className="text-button" onClick={removeBackdrop}>
              Remove background image
            </button>
          ) : (
            <p className="quiet">The image stays on your device. Until you add one, the solid colour is used.</p>
          )}
          <Range label="Blur" value={bg.imageBlur} min={0} max={60} onChange={(imageBlur) => dress("background", { imageBlur }, "backdrop blur")} />
          <Range label="Dim" value={bg.imageDim} min={0} max={80} unit="%" onChange={(imageDim) => dress("background", { imageDim }, "backdrop dim")} />
        </>
      ) : null}
      {bg.kind === "transparent" ? <p className="quiet">No background is drawn. Export as PNG or WebP to keep the transparency; JPEG fills it with white.</p> : null}
      {picker.field}
    </>
  );
}

/* Frames */

const themed = frameOptions.filter((frame) => frame.themed);

export function FrameShelf() {
  const { look, small, edit } = useDesk();
  const { frame, layout, border } = look;
  const samples = useMemo(() => {
    const plain = { ...defaultLook(), border };
    const mat = { inset: layout.inset, insetColor: layout.insetColor };
    const sample = (kind: FrameKind, over: Partial<Look["frame"]> = {}): Look => {
      const other = withFrame({ ...plain, layout: { ...plain.layout, ...(frame.kind === "moulding" ? mat : { insetColor: "#ffffff" }) } }, kind);
      const same = kind === frame.kind ? { ...other, layout: { ...other.layout, radius: layout.radius, inset: layout.inset, insetColor: layout.insetColor } } : other;
      return { ...same, frame: { ...frame, kind, ...over } };
    };
    return {
      paints: framePaints.map(({ name, color }) => ({ name, color, look: sample("moulding", { paint: color }) })),
      others: themed.map(({ id, label }) => ({ id, label, look: sample(id) })),
      none: sample("none"),
    };
  }, [frame, layout.inset, layout.insetColor, layout.radius, border]);
  const put = (kind: FrameKind, over: Partial<Look["frame"]> = {}) =>
    edit((bench) => {
      const next = withFrame(bench.look, kind);
      return { ...bench, look: { ...next, frame: { ...next.frame, ...over } } };
    });
  return (
    <>
      <Row name="Picture frame">
        {samples.paints.map(({ name, color, look: sample }) => (
          <Item key={color} row="frame" name={name} className="corner corner-sawn" checked={frame.kind === "moulding" && frame.paint.toLowerCase() === color} onPick={() => put("moulding", { paint: color })}>
            <Corner look={sample} assets={small} />
          </Item>
        ))}
      </Row>
      <Row name="Windows and devices">
        {samples.others.map(({ id, label, look: sample }) => (
          <Item key={id} row="frame" name={label} className="corner" checked={frame.kind === id} onPick={() => put(id)}>
            <Corner look={sample} assets={small} />
          </Item>
        ))}
        <Item row="frame" name="None" className="corner" checked={frame.kind === "none"} onPick={() => put("none")}>
          <Corner look={samples.none} assets={small} />
        </Item>
      </Row>
    </>
  );
}

/** The space between a screenshot and its frame. In a picture frame it is the mat. */
export function Inset() {
  const { look, dress } = useDesk();
  const { inset, insetColor } = look.layout;
  const mat = look.frame.kind === "moulding";
  return (
    <>
      <Range label={mat ? "Mat width" : "Inset"} value={inset} min={0} max={80} onChange={(next) => dress("layout", { inset: next }, "inset")} />
      {inset > 0 ? (
        <>
          <Check label="Match the screenshot's edge colour" checked={insetColor === "auto"} onChange={(auto) => dress("layout", { insetColor: auto ? "auto" : "#ffffff" })} />
          {insetColor === "auto" ? null : <Colour label={mat ? "Mat colour" : "Inset colour"} value={insetColor} onChange={(color) => dress("layout", { insetColor: color }, "inset colour")} />}
        </>
      ) : null}
    </>
  );
}

export function FrameDetails() {
  const { look, doc, dress } = useDesk();
  const { kind, theme, paint, url } = look.frame;
  if (kind === "none") return <p>The screenshot hangs without a frame. Rounded corners and the shadow are still yours to choose.</p>;
  if (kind === "moulding")
    return (
      <>
        <Colour label="Paint of the frame" value={paint} onChange={(color) => dress("frame", { paint: color }, "frame paint")} />
        <Inset />
      </>
    );
  return (
    <>
      <Segments
        label="Frame colour"
        value={theme}
        options={[
          { id: "light", name: "Light" },
          { id: "dark", name: "Dark" },
        ]}
        onChange={(next) => dress("frame", { theme: next })}
      />
      {kind === "browser" ? <Words label="Address" ltr value={url} limit={120} onChange={(next) => dress("frame", { url: next }, "frame address")} /> : null}
      {kind === "window" ? <Words label="Title" value={doc.frame.title} limit={80} onChange={(title) => dress("frame", { title, autoTitle: false }, "frame title")} /> : null}
    </>
  );
}

/* Shadow and border */

const shadows: { id: ShadowPresetId | "custom"; label: string }[] = [...shadowPresets, { id: "custom", label: "Custom" }];

export function ShadowShelf() {
  const { look, small, dress } = useDesk();
  const shown = useDeferredValue(look);
  const docs = useMemo(() => new Map(shadows.map(({ id }) => [id, printOf(shown, { shadow: { ...shown.shadow, preset: id } })])), [shown]);
  return (
    <Row name="Shadow">
      {shadows.map(({ id, label }) => (
        <Item key={id} row="shadow" name={label} checked={look.shadow.preset === id} onPick={() => dress("shadow", { preset: id })}>
          <Scene doc={docs.get(id) ?? null} assets={small} />
        </Item>
      ))}
    </Row>
  );
}

export function ShadowDetails() {
  const { look, dress } = useDesk();
  const { shadow, border } = look;
  return (
    <>
      {shadow.preset === "none" ? null : <Colour label="Colour of the shadow" value={shadow.color} onChange={(color) => dress("shadow", { color }, "shadow colour")} />}
      {shadow.preset === "custom" ? (
        <>
          <Range label="Opacity" value={shadow.opacity} min={0} max={100} unit="%" onChange={(opacity) => dress("shadow", { opacity }, "shadow opacity")} />
          <Range label="Blur" value={shadow.blur} min={0} max={160} onChange={(blur) => dress("shadow", { blur }, "shadow blur")} />
          <Range label="Offset X" value={shadow.x} min={-100} max={100} onChange={(x) => dress("shadow", { x }, "shadow x")} />
          <Range label="Offset Y" value={shadow.y} min={-100} max={140} onChange={(y) => dress("shadow", { y }, "shadow y")} />
        </>
      ) : null}
      <Range label="Width of the border" value={border.width} min={0} max={16} step={0.5} onChange={(width) => dress("border", { width }, "border width")} />
      {border.width > 0 ? (
        <>
          <Colour label="Colour of the border" value={border.color} onChange={(color) => dress("border", { color }, "border colour")} />
          <Range label="Opacity of the border" value={border.opacity} min={0} max={100} unit="%" onChange={(opacity) => dress("border", { opacity }, "border opacity")} />
        </>
      ) : null}
    </>
  );
}
