export type Language = 'en' | 'tr';
export interface Section {
  slug: string;
  en: string;
  tr: string;
}
export interface Group {
  en: string;
  tr: string;
  pages: Section[];
}
export const DOCS: string;
export const LANGUAGES: Language[];
export const GROUPS: Group[];
export const SECTIONS: Section[];
export function bodyOf(text: string): string;
export function pathOf(language: Language, slug: string): string;
export function pageOf(language: Language, at: number): string;
export function summaryOf(language: Language, slug: string): string;
export function indexOf(language: Language): string;
