import type { ChatClientOptions, ChatConversation, ChatItem, ChatState } from '@wizmoni/sdk/chat';
import { MessageText, useChat } from '@wizmoni/sdk/react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useRef, useState } from 'react';
import './chat.css';

const words = {
  history: 'Your conversations',
  noHistory: 'No conversations yet',
  untitled: 'Conversation',
  startNew: 'New conversation',
  showMore: 'Show more',
  write: 'Write a message',
  send: 'Send',
  attach: 'Add a photo or file',
  retry: 'Try again',
  person: 'Talk to a person',
  finish: 'End the conversation',
  thinking: 'Thinking',
  reading: 'Looking it up',
  waiting: 'One moment',
  handoff: 'The team has been told. Someone will write here.',
  reopened: 'The assistant is back in the conversation',
  closed: 'The conversation has ended',
  signInHint: 'This chat is for people who are signed in.',
  unreachable: 'The chat cannot be reached right now.',
};

const wordFor = (name: string | null) => (name && name in words ? words[name as keyof typeof words] : '');

const dayOf = (at: string) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

function statusOf({ phase, activity }: ChatState): string {
  if (phase === 'signed-out') return words.signInHint;
  if (phase === 'failed') return words.unreachable;
  return wordFor(activity);
}

function Past({ item, isOpen, onOpen }: { item: ChatConversation; isOpen: boolean; onOpen: () => void }) {
  return (
    <li>
      <button type="button" className="own-chat-open" aria-current={isOpen || undefined} onClick={onOpen}>
        <span className="own-chat-name">{item.title || words.untitled}</span>
        <time className="own-chat-day">{dayOf(item.lastMessageAt)}</time>
      </button>
    </li>
  );
}

function Message({ item, onRetry }: { item: ChatItem; onRetry: () => void }) {
  return (
    <li className={`own-chat-message ${item.role}`}>
      {item.author && item.role !== 'user' && <b className="own-chat-author">{item.author}</b>}
      {item.files.length > 0 && (
        <p className="own-chat-files">
          {item.files.map((file, index) => (
            <span key={index} className="own-chat-file">
              {file.name}
            </span>
          ))}
        </p>
      )}
      {item.role === 'assistant' || item.role === 'agent' ? <MessageText className="own-chat-text" text={item.text} writing={item.state === 'writing'} /> : <div className="own-chat-text">{item.role === 'event' ? wordFor(item.event) : item.text}</div>}
      {item.state === 'failed' && (
        <button type="button" className="own-chat-retry" onClick={onRetry}>
          {words.retry}
        </button>
      )}
    </li>
  );
}

export function Chat(options: ChatClientOptions) {
  const { client, items, history, conversation, config, ...state } = useChat(options);
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const form = useRef<HTMLFormElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const send = (event: FormEvent) => {
    event.preventDefault();
    void client.send(text, { files });
    setText('');
    setFiles([]);
    form.current?.reset();
    if (scroller.current) scroller.current.scrollTop = 0;
  };

  const sendOnEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    form.current?.requestSubmit();
  };

  return (
    <section className="own-chat">
      <aside className="own-chat-aside">
        <button type="button" className="own-chat-new" onClick={() => client.startNew()}>
          {words.startNew}
        </button>
        <h3 className="own-chat-heading">{words.history}</h3>
        <ul className="own-chat-past">
          {history?.items.map((item) => <Past key={item.id} item={item} isOpen={item.id === conversation?.id} onOpen={() => void client.openConversation(item.id)} />)}
          {!history?.items.length && <li className="own-chat-none">{words.noHistory}</li>}
        </ul>
        <button type="button" className="own-chat-more" hidden={!history?.more} onClick={() => void client.loadHistory({ more: true })}>
          {words.showMore}
        </button>
      </aside>
      <div className="own-chat-main">
        <header className="own-chat-bar">
          <h2 className="own-chat-title">{conversation?.title || config?.bot.name}</h2>
          <button type="button" className="own-chat-action" hidden={!config?.features.person || conversation?.status !== 'open'} onClick={() => void client.askForPerson()}>
            {words.person}
          </button>
          <button type="button" className="own-chat-action" hidden={!conversation || conversation.status === 'closed'} onClick={() => void client.finish()}>
            {words.finish}
          </button>
        </header>
        <div ref={scroller} className="own-chat-scroll">
          <ol className="own-chat-thread" role="log">
            {items.map((item) => (
              <Message key={item.key} item={item} onRetry={() => void client.retry(item.key)} />
            ))}
          </ol>
        </div>
        <p className="own-chat-status">{statusOf({ ...state, items, history, conversation, config })}</p>
        <form ref={form} className="own-chat-form" onSubmit={send}>
          <label className="own-chat-attach" title={words.attach} hidden={!config?.features.files} data-count={files.length || ''}>
            +
            <input type="file" className="own-chat-picker" multiple aria-label={words.attach} onChange={(event) => setFiles([...(event.target.files ?? [])])} />
          </label>
          <textarea className="own-chat-field" rows={1} value={text} placeholder={words.write} aria-label={words.write} onChange={(event) => setText(event.target.value)} onKeyDown={sendOnEnter} />
          <button className="own-chat-send">{words.send}</button>
        </form>
      </div>
    </section>
  );
}
