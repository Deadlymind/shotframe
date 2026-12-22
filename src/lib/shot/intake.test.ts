import { describe, expect, it } from "vitest";
import { keptSize, MAX_IMAGE_PIXELS, sizedSvg } from "./intake";

describe("the size at which a picture is kept", () => {
  it("goes by the number of pixels, not by the longer side", () => {
    expect(keptSize({ width: 1440, height: 12_000 })).toEqual({ width: 1440, height: 12_000, reduced: false });
    expect(keptSize({ width: 6000, height: 6000 })).toEqual({ width: 6000, height: 6000, reduced: false });
  });

  it("brings larger pictures down to what fits, in their own shape", () => {
    const { width, height, reduced } = keptSize({ width: 9000, height: 6000 });
    expect(reduced).toBe(true);
    expect(width * height).toBeLessThanOrEqual(MAX_IMAGE_PIXELS);
    expect(width * height).toBeGreaterThan(MAX_IMAGE_PIXELS * 0.99);
    expect(width / height).toBeCloseTo(1.5);
  });

  it("stays inside the longest canvas a browser can draw", () => {
    expect(keptSize({ width: 100, height: 64_000 })).toEqual({ width: 50, height: 32_000, reduced: true });
    expect(keptSize({ width: 1, height: 90_000 }).width).toBe(1);
  });
});

describe("the size of a drawing", () => {
  const size = (svg: string) => {
    const sized = sizedSvg(svg);
    return sized && [sized.width, sized.height];
  };

  it("comes from the viewBox when there is nothing else", () => {
    const sized = sizedSvg('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="5" height="5"/></svg>');
    expect(sized).toMatchObject({ width: 2000, height: 1333 });
    expect(sized?.svg).toBe('<?xml version="1.0"?>\n<svg width="2000" height="1333" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 800"><rect width="5" height="5"/></svg>');
  });

  it("is at least 2000 pixels on the longer side and never less than the file asks for", () => {
    expect(size('<svg width="24" height="24" viewBox="0 0 24 24"/>')).toEqual([2000, 2000]);
    expect(size('<svg width="3000px" height="1500px" viewBox="0 0 30 15"/>')).toEqual([3000, 1500]);
    expect(size('<svg viewBox="0,0, 100 , 400"/>')).toEqual([500, 2000]);
    expect(size('<svg width="4in" viewBox="0 0 2 1"/>')).toEqual([2000, 1000]);
    expect(size('<svg width="100%" height="100%" viewBox="0 0 3 4"/>')).toEqual([1500, 2000]);
  });

  it("enlarges the drawing and not only its paper", () => {
    expect(sizedSvg("<svg height='50' width='100' stroke-width='2'><path/></svg>")?.svg).toBe("<svg width=\"2000\" height=\"1000\" viewBox=\"0 0 100 50\" stroke-width='2'><path/></svg>");
  });

  it("is left to the browser when the file does not say", () => {
    expect(sizedSvg('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>')).toBeNull();
    expect(sizedSvg('<svg viewBox="0 0 0 0"/>')).toBeNull();
    expect(sizedSvg('<svg viewBox="0 0 1e999 5"/>')).toBeNull();
    expect(sizedSvg("GIF89a")).toBeNull();
  });
});
