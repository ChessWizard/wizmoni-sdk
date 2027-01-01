declare module 'jsdom' {
  export type DOMWindow = Window & typeof globalThis;
  export class VirtualConsole {}
  export class JSDOM {
    constructor(html: string, options: { url: string; runScripts: 'dangerously'; pretendToBeVisual: boolean; virtualConsole: VirtualConsole });
    readonly window: DOMWindow;
  }
}
