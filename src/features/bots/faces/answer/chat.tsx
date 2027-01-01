import type { ChatClient, ChatClientOptions, ChatItem, ChatState } from '@wizmoni/sdk/chat';
import { MessageText, useChat } from '@wizmoni/sdk/react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import './chat.css';

const words = {
  bar: 'Ask anything',
  launcher: 'Ask us',
  thinking: 'Thinking',
  reading: 'Looking it up',
  waiting: 'One moment',
  notSent: 'Not sent.',
  retry: 'Try again',
  good: 'Good answer',
  bad: 'Bad answer',
  handoff: 'The team has been told. Someone will write here.',
  signInHint: 'This chat is for people who are signed in.',
  unreachable: 'The chat cannot be reached right now.',
};

interface Turn {
  question: ChatItem;
  answers: ChatItem[];
}

const wordFor = (name: string | null) => (name && name in words ? words[name as keyof typeof words] : '');

function statusOf({ phase, activity }: ChatState): string {
  if (phase === 'signed-out') return words.signInHint;
  if (phase === 'failed') return words.unreachable;
  return wordFor(activity);
}

function turnsOf(items: ChatItem[]): Turn[] {
  const turns: Turn[] = [];
  for (const item of items) {
    if (item.role === 'user') turns.unshift({ question: item, answers: [] });
    else if (item.event !== 'greeting') turns[0]?.answers.push(item);
  }
  return turns;
}

function Rate({ client, item, value, label }: { client: ChatClient; item: ChatItem; value: 'up' | 'down'; label: string }) {
  const isChosen = item.rating === value;
  return (
    <button type="button" className="own-chat-rate" aria-pressed={isChosen} onClick={() => item.id && void client.rate(item.id, isChosen ? null : value)}>
      {label}
    </button>
  );
}

function Answer({ client, item, canRate }: { client: ChatClient; item: ChatItem; canRate: boolean }) {
  return (
    <div className={`own-chat-answer ${item.role}`}>
      {item.role === 'agent' && <b className="own-chat-author">{item.author}</b>}
      {item.role === 'event' ? <div className="own-chat-text">{wordFor(item.event)}</div> : <MessageText className="own-chat-text" text={item.text} writing={item.state === 'writing'} />}
      {canRate && item.role === 'assistant' && item.state === 'done' && (
        <p className="own-chat-rating">
          <Rate client={client} item={item} value="up" label={words.good} />
          <Rate client={client} item={item} value="down" label={words.bad} />
        </p>
      )}
    </div>
  );
}

export function Chat(options: ChatClientOptions) {
  const { client, ...state } = useChat(options);
  const [text, setText] = useState('');
  const turns = turnsOf(state.items);

  const send = (event: FormEvent) => {
    event.preventDefault();
    void client.send(text);
    setText('');
  };

  return (
    <section className="own-chat">
      <form className="own-chat-form" onSubmit={send}>
        <input className="own-chat-field" value={text} placeholder={words.bar} aria-label={words.bar} onChange={(event) => setText(event.target.value)} />
        <button className="own-chat-send">{words.launcher}</button>
      </form>
      <ul className="own-chat-starters">
        {(turns.length ? [] : (state.config?.starters ?? [])).map((starter) => (
          <li key={starter}>
            <button type="button" className="own-chat-starter" onClick={() => void client.send(starter)}>
              {starter}
            </button>
          </li>
        ))}
      </ul>
      <p className="own-chat-status" role="status">
        {statusOf(state)}
      </p>
      <ol className="own-chat-turns">
        {turns.map(({ question, answers }) => (
          <li key={question.key} className="own-chat-turn">
            <h3 className="own-chat-question">{question.text}</h3>
            <div className="own-chat-answers">
              {answers.map((item) => (
                <Answer key={item.key} client={client} item={item} canRate={state.config?.features.rating ?? false} />
              ))}
            </div>
            {question.state === 'failed' && (
              <p className="own-chat-failed">
                {words.notSent}{' '}
                <button type="button" className="own-chat-retry" onClick={() => void client.retry(question.key)}>
                  {words.retry}
                </button>
              </p>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
