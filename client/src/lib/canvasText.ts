/** Split text into lines no wider than `width` in the canvas's current font. */
export function wrapText(c: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tried = line ? `${line} ${word}` : word;
    if (line && c.measureText(tried).width > width) {
      lines.push(line);
      line = word;
    } else line = tried;
  }
  lines.push(line);
  return lines;
}
