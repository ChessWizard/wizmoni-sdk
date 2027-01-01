import type { WizmoniChatElement } from '@wizmoni/sdk/chat';
import { WizmoniChat } from '@wizmoni/sdk/react';
import { useRef, useState } from 'react';
import { connection } from './connection';
import { OwnChat } from './own-chat';

export function App() {
  const chat = useRef<WizmoniChatElement>(null);
  const [isOwn, setOwn] = useState(false);
  return (
    <main>
      <h1>Light for long evenings</h1>
      <p>Lamps made by hand in small numbers, sent to your door within two days.</p>
      <label>
        <input type="checkbox" checked={isOwn} onChange={(event) => setOwn(event.target.checked)} /> Use the chat this page draws itself
      </label>
      {isOwn ? (
        <OwnChat />
      ) : (
        <>
          <button type="button" onClick={() => chat.current?.ask('Where is my order?')}>
            Where is my order?
          </button>
          <WizmoniChat ref={chat} {...connection} preset="paper" accent="#0f766e" draggable onMessage={(message) => console.log(message.author, message.text)}>
            <small slot="footer">Answers may be wrong.</small>
          </WizmoniChat>
        </>
      )}
    </main>
  );
}
