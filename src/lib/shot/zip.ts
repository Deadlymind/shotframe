/**
 * A small ZIP writer and reader. Pictures are already compressed, so files are stored as they are;
 * that keeps the writer short, fast and free of dependencies. The reader also takes deflated entries,
 * in case somebody has unpacked a project file and packed it again.
 */

export type ZipEntry = { name: string; data: Blob | Uint8Array<ArrayBuffer> };
export type ZipFile = { name: string; data: Uint8Array<ArrayBuffer> };

const table = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = table[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function stamp(date: Date): { time: number; day: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** Writes little-endian numbers: [bytes, value] pairs. */
function header(fields: readonly (readonly [2 | 4, number])[]): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(fields.reduce((sum, [size]) => sum + size, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return out;
}

/** Two files with the same name in one ZIP would overwrite each other when unpacked: the second becomes "name (2)". */
export function uniqueNames(names: readonly string[]): string[] {
  const taken = new Set<string>();
  return names.map((name) => {
    const dot = name.lastIndexOf(".");
    const [stem, ending] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
    let next = name;
    for (let n = 2; taken.has(next.toLowerCase()); n++) next = `${stem} (${n})${ending}`;
    taken.add(next.toLowerCase());
    return next;
  });
}

export async function writeZip(entries: readonly ZipEntry[], date = new Date()): Promise<Blob> {
  const { time, day } = stamp(date);
  const parts: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0;
  let directorySize = 0;
  const names = uniqueNames(entries.map((entry) => entry.name));
  for (const [i, entry] of entries.entries()) {
    const name = new TextEncoder().encode(names[i]);
    const bytes = entry.data instanceof Blob ? new Uint8Array(await entry.data.arrayBuffer()) : entry.data;
    const crc = crc32(bytes);
    // Bit 11 says that names are UTF-8.
    const shared = [[2, 20], [2, 0x0800], [2, 0], [2, time], [2, day], [4, crc], [4, bytes.length], [4, bytes.length], [2, name.length], [2, 0]] as const;
    const local = header([[4, 0x04034b50], ...shared]);
    parts.push(local, name, entry.data instanceof Blob ? entry.data : bytes);
    const central = header([[4, 0x02014b50], [2, 20], ...shared, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
    directory.push(central, name);
    offset += local.length + name.length + bytes.length;
    directorySize += central.length + name.length;
  }
  const end = header([[4, 0x06054b50], [2, 0], [2, 0], [2, entries.length], [2, entries.length], [4, directorySize], [4, offset], [2, 0]]);
  return new Blob([...parts, ...directory, end], { type: "application/zip" });
}

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const damaged = () => new Error("The file is damaged or is not a ZIP file.");

/** Unpacks a ZIP. `limit` is the most bytes the unpacked files may have together. */
export async function readZip(source: Blob, limit = 1_000_000_000): Promise<ZipFile[]> {
  const bytes = new Uint8Array(await source.arrayBuffer());
  const view = new DataView(bytes.buffer);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw damaged();
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  let total = 0;
  const files: ZipFile[] = [];
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || view.getUint32(at, true) !== 0x02014b50) throw damaged();
    const method = view.getUint16(at + 10, true);
    const crc = view.getUint32(at + 16, true);
    const packed = view.getUint32(at + 20, true);
    const size = view.getUint32(at + 24, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const name = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength));
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    if (name.endsWith("/")) continue;
    total += size;
    if (total > limit) throw new Error("The file unpacks to more than this browser can hold.");
    if (local + 30 > bytes.length) throw damaged();
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    if (start + packed > bytes.length) throw damaged();
    const stored = bytes.slice(start, start + packed);
    if (method !== 0 && method !== 8) throw damaged();
    const data = method === 0 ? stored : await inflate(stored);
    if (data.length !== size || crc32(data) !== crc) throw damaged();
    files.push({ name, data });
  }
  return files;
}
