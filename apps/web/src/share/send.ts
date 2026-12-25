/** Hands a picture over: to the phone's own share sheet, or else to the clipboard, or else to the downloads. */
export type Sent = 'shared' | 'closed' | 'copied' | 'saved' | 'again';

/**
 * Call it straight from the tap: Safari opens the sheet only then. `waited` says the picture was not ready at the tap.
 * Only the file goes along. With a text or a link beside it, some apps drop the picture.
 */
export async function send(file: File, waited = false): Promise<Sent> {
  if (canShare(file)) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      const why = (e as Error)?.name;
      // Closed without picking anyone, or a second tap while the sheet is still open.
      if (why === 'AbortError' || why === 'InvalidStateError') return 'closed';
      // The tap was too long ago. The next one finds the picture ready.
      if (waited && why === 'NotAllowedError') return 'again';
    }
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ [file.type]: file })]);
    return 'copied';
  } catch {
    save(file);
    return 'saved';
  }
}

function canShare(file: File): boolean {
  try {
    return !!navigator.share && !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
}
function save(file: File): void {
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
