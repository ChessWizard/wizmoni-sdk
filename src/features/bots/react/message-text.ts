import { MarkdownView } from '@wizmoni/sdk/chat';
import type { HTMLAttributes, ReactElement } from 'react';
import { createElement, useEffect, useLayoutEffect, useRef } from 'react';

export interface MessageTextProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'dangerouslySetInnerHTML'> {
  /** What the bot or your team wrote, in Markdown: `item.text`. */
  text: string;
  /** More is still coming, so a half-written mark at the end stays out of sight: `item.state === 'writing'`. */
  writing?: boolean;
}

const useBeforePaint = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/** The text of a message in a chat you draw yourself: its Markdown becomes paragraphs, lists, tables and links, and HTML in it stays text. */
export function MessageText({ text, writing = false, ...rest }: MessageTextProps): ReactElement {
  const place = useRef<HTMLDivElement>(null);
  const view = useRef<MarkdownView | null>(null);
  useBeforePaint(() => {
    const element = place.current as HTMLDivElement;
    if (view.current?.element !== element) view.current = new MarkdownView(element);
    view.current.write(text, writing);
  }, [text, writing]);
  return createElement('div', { ...rest, ref: place });
}
