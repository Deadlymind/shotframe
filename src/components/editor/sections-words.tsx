"use client";
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { CSSProperties } from "react";
import { fonts, fontStack } from "@/lib/shot/defaults";
import type { FontId, Watermark, WatermarkPosition } from "@/lib/shot/types";
import { textColors } from "@/lib/shot/wall";
import { Check, Colour, Range, Segments, Words } from "./controls";
import { useDesk } from "./desk";
import { Item, Row } from "./prints";

const swatches = ["#14153a", "#f4f4ff", "#ffffff", "#1e293b", "#3b0764", "#7c2d12"];

/* Caption */

const specimen = (id: FontId): CSSProperties => (id === "wide" ? { fontStretch: "125%", fontWeight: 800 } : { fontFamily: fontStack(id), fontWeight: 700 });

export function CaptionShelf() {
  const { look, dress } = useDesk();
  const { enabled, font } = look.caption;
  return (
    <Row name="Font">
      <Item row="caption" name="No title" className="specimen" checked={!enabled} onPick={() => dress("caption", { enabled: false })}>
        <i className="specimen-none" />
      </Item>
      {fonts.map(({ id, label }) => (
        <Item key={id} row="caption" name={label} className="specimen" checked={enabled && font === id} onPick={() => dress("caption", { enabled: true, font: id })}>
          <b style={specimen(id)} translate="no" aria-hidden="true">
            Rag
          </b>
        </Item>
      ))}
    </Row>
  );
}

export function CaptionDetails() {
  const { look, doc, dress, layout, assets } = useDesk();
  const { caption } = look;
  const { caption: color } = textColors(look, layout, assets.bgImage?.edgeColor);
  return (
    <>
      <Check label="Show a title" checked={caption.enabled} onChange={(enabled) => dress("caption", { enabled })} />
      {caption.enabled ? (
        <>
          <Words label="Title text" value={doc.caption.title} limit={200} rows={2} onChange={(title) => dress("caption", { title, autoTitle: false }, "caption title")} />
          <Words label="Subtitle text" value={caption.subtitle} limit={200} placeholder="Subtitle (optional)" onChange={(subtitle) => dress("caption", { subtitle }, "caption subtitle")} />
          <div className="pair">
            <Segments
              label="Place"
              value={caption.position}
              options={[
                { id: "top", name: "Above" },
                { id: "bottom", name: "Below" },
              ]}
              onChange={(position) => dress("caption", { position })}
            />
            <Segments
              label="Align"
              value={caption.align}
              options={[
                { id: "left", name: "Left", icon: <AlignLeft size={18} aria-hidden="true" /> },
                { id: "center", name: "Centre", icon: <AlignCenter size={18} aria-hidden="true" /> },
                { id: "right", name: "Right", icon: <AlignRight size={18} aria-hidden="true" /> },
              ]}
              onChange={(align) => dress("caption", { align })}
            />
          </div>
          <Range label="Size" value={caption.size} min={20} max={120} onChange={(size) => dress("caption", { size }, "caption size")} />
          <Colour label="Colour" value={color} swatches={swatches} onChange={(next) => dress("caption", { color: next, autoColor: false }, "caption colour")} />
        </>
      ) : (
        <p className="quiet">A title and a line below it, above or below the frame. The picture makes room for them.</p>
      )}
    </>
  );
}

/* Watermark */

const places: { id: WatermarkPosition; name: string }[] = [
  { id: "tl", name: "Top left" },
  { id: "tc", name: "Top centre" },
  { id: "tr", name: "Top right" },
  { id: "bl", name: "Bottom left" },
  { id: "bc", name: "Bottom centre" },
  { id: "br", name: "Bottom right" },
];

export const watermarkPlace = ({ enabled, position }: Watermark): string => (enabled ? (places.find(({ id }) => id === position)?.name ?? "None") : "None");

export function WatermarkShelf() {
  const { look, dress } = useDesk();
  const { enabled, position } = look.watermark;
  return (
    <Row name="Watermark position">
      <Item row="watermark" name="No watermark" className="corner-map" checked={!enabled} onPick={() => dress("watermark", { enabled: false })}>
        <i />
      </Item>
      {places.map(({ id, name }) => (
        <Item key={id} row="watermark" name={name} className="corner-map" checked={enabled && position === id} onPick={() => dress("watermark", { enabled: true, position: id })}>
          <i data-place={id} />
        </Item>
      ))}
    </Row>
  );
}

export function WatermarkDetails() {
  const { look, doc, dress, layout, assets } = useDesk();
  const { watermark } = look;
  const { watermark: color } = textColors(look, layout, assets.bgImage?.edgeColor);
  return (
    <>
      <Check label="Show a small watermark" checked={watermark.enabled} onChange={(enabled) => dress("watermark", { enabled })} />
      {watermark.enabled ? (
        <>
          <Words label="Watermark text" value={doc.watermark.text} limit={80} onChange={(text) => dress("watermark", { text, autoText: false }, "watermark text")} />
          <Range label="Size" value={watermark.size} min={10} max={40} onChange={(size) => dress("watermark", { size }, "watermark size")} />
          <Range label="Opacity" value={watermark.opacity} min={10} max={100} unit="%" onChange={(opacity) => dress("watermark", { opacity }, "watermark opacity")} />
          <Colour label="Colour" value={color} swatches={swatches} onChange={(next) => dress("watermark", { color: next, autoColor: false }, "watermark colour")} />
        </>
      ) : (
        <p className="quiet">ShotFrame never adds one by itself. Turn it on to put your own name or address into a corner.</p>
      )}
    </>
  );
}
