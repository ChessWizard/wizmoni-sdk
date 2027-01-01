import { ChatClient, MarkdownView } from '@wizmoni/sdk/chat';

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

const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

const dayOf = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

function statusOf({ phase, activity }) {
  if (phase === 'signed-out') return words.signInHint;
  if (phase === 'failed') return words.unreachable;
  return words[activity] ?? '';
}

export function mountChat(root, options) {
  const client = new ChatClient(options);
  const rows = new Map();
  const chat = make('section', 'own-chat');
  const aside = make('aside', 'own-chat-aside');
  const past = make('ul', 'own-chat-past');
  const main = make('div', 'own-chat-main');
  const bar = make('header', 'own-chat-bar');
  const title = make('h2', 'own-chat-title');
  const scroller = make('div', 'own-chat-scroll');
  const thread = make('ol', 'own-chat-thread');
  const status = make('p', 'own-chat-status');
  const form = make('form', 'own-chat-form');
  const label = make('label', 'own-chat-attach', '+');
  const picker = make('input', 'own-chat-picker');
  const field = make('textarea', 'own-chat-field');

  function button(className, text, onClick) {
    const made = make('button', className, text);
    made.type = 'button';
    made.addEventListener('click', onClick);
    return made;
  }

  const older = button('own-chat-more', words.showMore, () => client.loadHistory({ more: true }));
  const person = button('own-chat-action', words.person, () => client.askForPerson());
  const finish = button('own-chat-action', words.finish, () => client.finish());

  thread.setAttribute('role', 'log');
  label.title = words.attach;
  picker.type = 'file';
  picker.multiple = true;
  picker.setAttribute('aria-label', words.attach);
  field.rows = 1;
  field.placeholder = words.write;
  field.setAttribute('aria-label', words.write);
  label.append(picker);
  aside.append(button('own-chat-new', words.startNew, () => client.startNew()), make('h3', 'own-chat-heading', words.history), past, older);
  bar.append(title, person, finish);
  scroller.append(thread);
  form.append(label, field, make('button', 'own-chat-send', words.send));
  main.append(bar, scroller, status, form);
  chat.append(aside, main);
  root.append(chat);

  function rowOf(item) {
    const known = rows.get(item.key);
    if (known) return known;
    const row = make('li', `own-chat-message ${item.role}`);
    const text = make('div', 'own-chat-text');
    const files = make('p', 'own-chat-files');
    const retry = button('own-chat-retry', words.retry, () => client.retry(item.key));
    if (item.author && item.role !== 'user') row.append(make('b', 'own-chat-author', item.author));
    if (item.files.length) row.append(files);
    files.append(...item.files.map(({ name }) => make('span', 'own-chat-file', name)));
    row.append(text);
    rows.set(item.key, { row, text, retry, view: new MarkdownView(text) });
    return rows.get(item.key);
  }

  function drawPast({ history, conversation }) {
    const items = history?.items ?? [];
    past.replaceChildren(
      ...items.map((item) => {
        const row = make('li', '');
        const open = button('own-chat-open', '', () => client.openConversation(item.id));
        if (item.id === conversation?.id) open.setAttribute('aria-current', 'true');
        open.append(make('span', 'own-chat-name', item.title || words.untitled), make('time', 'own-chat-day', dayOf(item.lastMessageAt)));
        row.append(open);
        return row;
      }),
    );
    if (!items.length) past.append(make('li', 'own-chat-none', words.noHistory));
    older.hidden = !history?.more;
  }

  let drawn = null;

  function draw() {
    const state = client.getState();
    if (drawn?.history !== state.history || drawn?.conversation?.id !== state.conversation?.id) drawPast(state);
    drawn = state;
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
    title.textContent = state.conversation?.title || state.config?.bot.name || '';
    status.textContent = statusOf(state);
    person.hidden = !state.config?.features.person || state.conversation?.status !== 'open';
    finish.hidden = !state.conversation || state.conversation.status === 'closed';
    label.hidden = !state.config?.features.files;
    label.dataset.count = picker.files.length || '';
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    client.send(field.value, { files: [...picker.files] });
    form.reset();
    draw();
    scroller.scrollTop = 0;
  });
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    event.preventDefault();
    form.requestSubmit();
  });
  picker.addEventListener('change', draw);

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
