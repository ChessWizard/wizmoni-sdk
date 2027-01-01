import type { ChatClient } from '../../chat/client';
import type { ChatFile } from '../../chat/state';
import { h, icon } from './dom';

export const PICTURES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
export const ACCEPTED = [...PICTURES, 'application/pdf', 'text/*', '.md', '.csv', '.json', '.docx', '.xlsx', '.pptx', '.log', '.xml', '.yaml', '.yml'].join(',');

export function sizeOf(bytes: number, locale: string): string {
  const large = bytes >= 100_000;
  return new Intl.NumberFormat(locale, { style: 'unit', unit: large ? 'megabyte' : 'kilobyte', maximumFractionDigits: large ? 1 : 0 }).format(large ? bytes / 1_000_000 : Math.max(1, bytes / 1_000));
}

/** Keeps the addresses of pictures and files on this page, and gives them back when the chat goes away. */
export class Shelf {
  private readonly addresses = new Map<Blob | string, string | Promise<string>>();

  constructor(private readonly client: ChatClient) {}

  /** The address of something the person chose just now. */
  local(blob: Blob): string {
    const known = this.addresses.get(blob);
    if (typeof known === 'string') return known;
    const address = URL.createObjectURL(blob);
    this.addresses.set(blob, address);
    return address;
  }

  async addressOf(file: ChatFile): Promise<string> {
    if (file.source) return this.local(file.source);
    const id = file.id as string;
    const known = this.addresses.get(id);
    if (known) return known;
    const asked = this.client.file(id).then((blob) => URL.createObjectURL(blob));
    this.addresses.set(id, asked);
    try {
      const address = await asked;
      this.addresses.set(id, address);
      return address;
    } catch (error) {
      this.addresses.delete(id);
      throw error;
    }
  }

  clear(): void {
    for (const address of this.addresses.values()) if (typeof address === 'string') URL.revokeObjectURL(address);
    this.addresses.clear();
  }
}

/** Files of a message: pictures as pictures, everything else by name. Both open when clicked. */
export function fileList(files: readonly ChatFile[], shelf: Shelf, locale: string): HTMLElement {
  return h(
    'div',
    { class: 'files', part: 'files' },
    ...files.map((file) => {
      const open = async () => {
        const address = await shelf.addressOf(file).catch(() => null);
        if (address) h('a', { href: address, download: file.name, target: '_blank', rel: 'noopener' }).click();
      };
      if (!PICTURES.includes(file.mediaType)) return h('button', { type: 'button', class: 'file', onclick: () => void open() }, icon('file'), h('span', {}, h('b', {}, file.name), file.size !== null && h('small', {}, sizeOf(file.size, locale))));
      const picture = h('img', { alt: file.name, loading: 'lazy' });
      void shelf.addressOf(file).then(
        (address) => (picture.src = address),
        () => undefined,
      );
      return h('button', { type: 'button', class: 'picture', title: file.name, onclick: () => void open() }, picture);
    }),
  );
}
