export const CHANGELOGS: Readonly<Record<'en' | 'tr', string>>;
export function wholeLinks(text: string, base: string): string;
export function releaseNotes(text: string, version: string): string | null;
export function integrityOf(content: string | Uint8Array): string;
