/**
 * Tells whether anything can be drawn on this canvas. Beyond a limit of their own some browsers draw nothing, above all
 * on phones, and they do not say so: the picture would simply be empty.
 */
export function draws(ctx: CanvasRenderingContext2D): boolean {
  const [x, y] = [ctx.canvas.width - 1, ctx.canvas.height - 1];
  ctx.fillRect(x, y, 1, 1);
  const works = ctx.getImageData(x, y, 1, 1).data[3] === 255;
  ctx.clearRect(x, y, 1, 1);
  return works;
}
