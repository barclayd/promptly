const CHUNK_SIZE = 8192;

export const writeComposerOutput = async (
  output: string,
  write: (chunk: string) => Promise<void>,
) => {
  // The model has already finished. Let the reader set the pace.
  let start = 0;
  while (start < output.length) {
    let end = Math.min(start + CHUNK_SIZE, output.length);
    // Keep surrogate pairs together across NDJSON lines.
    if ((output.codePointAt(end - 1) ?? 0) > 0xffff) end--;
    await write(output.slice(start, end));
    start = end;
  }
};
