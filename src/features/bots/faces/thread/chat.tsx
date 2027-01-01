import type { ChatClientOptions, ChatItem, ChatState } from '@wizmoni/sdk/chat';
import { MessageText, useChat } from '@wizmoni/sdk/react';
import type { FormEvent } from 'react';
import { useRef, useState } from 'react';
import './chat.css';

const words = {
  write: 'Write a message',
  send: 'Send',
  retry: 'Try again',
  person: 'Talk to a person',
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

function statusOf({ phase, activity }: ChatState): string {
  if (phase === 'signed-out') return words.signInHint;
  if (phase === 'failed') return words.unreachable;
  return wordFor(activity);
}

function Words({ item }: { item: ChatItem }) {
  if (item.role === 'event') return <div className="own-chat-text">{wordFor(item.event)}</div>;
  if (item.role === 'user') return <div className="own-chat-text">{item.text}</div>;
  return <MessageText className="own-chat-text" text={item.text} writing={item.state === 'writing'} />;
}

export function Chat(options: ChatClientOptions) {
  const { client, ...state } = useChat(options);
  const [text, setText] = useState('');
  const scroller = useRef<HTMLDivElement>(null);

  const send = (event: FormEvent) => {
    event.preventDefault();
    void client.send(text);
    setText('');
    if (scroller.current) scroller.current.scrollTop = 0;
  };

  return (
    <section className="own-chat">
      <div ref={scroller} className="own-chat-scroll">
        <ol className="own-chat-thread" role="log">
          {state.items.map((item) => (
            <li key={item.key} className={`own-chat-message ${item.role}`}>
              {item.role === 'agent' && <b className="own-chat-author">{item.author}</b>}
              <Words item={item} />
              {item.state === 'failed' && (
                <button type="button" className="own-chat-retry" onClick={() => void client.retry(item.key)}>
                  {words.retry}
                </button>
              )}
            </li>
          ))}
        </ol>
      </div>
      <p className="own-chat-status">{statusOf(state)}</p>
      <form className="own-chat-form" onSubmit={send}>
        <input className="own-chat-field" value={text} placeholder={words.write} aria-label={words.write} onChange={(event) => setText(event.target.value)} />
        <button className="own-chat-send">{words.send}</button>
      </form>
      <button type="button" className="own-chat-person" hidden={!state.config?.features.person || state.conversation?.status !== 'open'} onClick={() => void client.askForPerson()}>
        {words.person}
      </button>
    </section>
  );
}
