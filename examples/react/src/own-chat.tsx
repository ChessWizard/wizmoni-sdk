import { MessageText, useChat } from '@wizmoni/sdk/react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import { connection } from './connection';

export function OwnChat() {
  const { items, activity, phase, problem, config, client } = useChat(connection);
  const [text, setText] = useState('');

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!text.trim()) return;
    void client.send(text);
    setText('');
  };

  if (phase === 'failed') return <p role="alert">{problem?.message}</p>;
  return (
    <section className="own-chat" aria-label="Chat">
      <ol aria-live="polite">
        {items.map((item) => (
          <li key={item.key} data-role={item.role}>
            {item.role === 'user' ? item.text : <MessageText text={item.text} writing={item.state === 'writing'} />}
            {item.state === 'failed' && (
              <button type="button" onClick={() => void client.retry(item.key)}>
                Send again
              </button>
            )}
          </li>
        ))}
        {(activity === 'thinking' || activity === 'reading') && <li data-role="assistant">…</li>}
      </ol>
      {items.length < 2 && config?.starters.map((question) => (
        <button key={question} type="button" onClick={() => void client.send(question)}>
          {question}
        </button>
      ))}
      <form onSubmit={send}>
        <input value={text} onChange={(event) => setText(event.target.value)} placeholder="Ask about the lamps" aria-label="Message" />
        <button type="submit">Send</button>
      </form>
    </section>
  );
}
