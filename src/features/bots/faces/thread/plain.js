import { ChatClient, MarkdownView } from '@wizmoni/sdk/chat';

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

const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

function statusOf({ phase, activity }) {
  if (phase === 'signed-out') return words.signInHint;
  if (phase === 'failed') return words.unreachable;
  return words[activity] ?? '';
}

export function mountChat(root, options) {
  const client = new ChatClient(options);
  const rows = new Map();
  const chat = make('section', 'own-chat');
  const scroller = make('div', 'own-chat-scroll');
  const thread = make('ol', 'own-chat-thread');
  const status = make('p', 'own-chat-status');
  const form = make('form', 'own-chat-form');
  const field = make('input', 'own-chat-field');
  const person = make('button', 'own-chat-person', words.person);

  thread.setAttribute('role', 'log');
  field.placeholder = words.write;
  field.setAttribute('aria-label', words.write);
  person.type = 'button';
  scroller.append(thread);
  form.append(field, make('button', 'own-chat-send', words.send));
  chat.append(scroller, status, form, person);
  root.append(chat);

  function rowOf(item) {
    const known = rows.get(item.key);
    if (known) return known;
    const row = make('li', `own-chat-message ${item.role}`);
    const text = make('div', 'own-chat-text');
    const retry = make('button', 'own-chat-retry', words.retry);
    retry.type = 'button';
    retry.addEventListener('click', () => client.retry(item.key));
    if (item.role === 'agent') row.append(make('b', 'own-chat-author', item.author));
    row.append(text);
    rows.set(item.key, { row, text, retry, view: new MarkdownView(text) });
    return rows.get(item.key);
  }

  function draw() {
    const state = client.getState();
    state.items.forEach((item, index) => {
      const { row, text, retry, view } = rowOf(item);
      if (item.role === 'event') text.textContent = words[item.event] ?? '';
      else if (item.role === 'user') text.textContent = item.text;
      else view.write(item.text, item.state === 'writing');
      if (item.state === 'failed') row.append(retry);
      else retry.remove();
      if (thread.children[index] !== row) thread.insertBefore(row, thread.children[index] ?? null);
    });
    while (thread.children.length > state.items.length) thread.lastElementChild.remove();
    status.textContent = statusOf(state);
    person.hidden = !state.config?.features.person || state.conversation?.status !== 'open';
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    client.send(field.value);
    field.value = '';
    scroller.scrollTop = 0;
  });
  person.addEventListener('click', () => client.askForPerson());

  const forget = client.subscribe(draw);
  const disconnect = client.connect();
  client.setVisible(true);
  client.load();
  draw();

  return () => {
    forget();
    disconnect();
    client.setVisible(false);
    chat.remove();
  };
}
