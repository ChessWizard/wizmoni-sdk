import { ChatClient, MarkdownView } from '@wizmoni/sdk/chat';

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

const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });

function statusOf({ phase, activity }) {
  if (phase === 'signed-out') return words.signInHint;
  if (phase === 'failed') return words.unreachable;
  return words[activity] ?? '';
}

function turnsOf(items) {
  const turns = [];
  for (const item of items) {
    if (item.role === 'user') turns.unshift({ question: item, answers: [] });
    else if (item.event !== 'greeting') turns[0]?.answers.push(item);
  }
  return turns;
}

export function mountChat(root, options) {
  const client = new ChatClient(options);
  const turns = new Map();
  const answers = new Map();
  const chat = make('section', 'own-chat');
  const form = make('form', 'own-chat-form');
  const field = make('input', 'own-chat-field');
  const starters = make('ul', 'own-chat-starters');
  const status = make('p', 'own-chat-status');
  const list = make('ol', 'own-chat-turns');

  field.placeholder = words.bar;
  field.setAttribute('aria-label', words.bar);
  status.setAttribute('role', 'status');
  form.append(field, make('button', 'own-chat-send', words.launcher));
  chat.append(form, starters, status, list);
  root.append(chat);

  function button(className, text, onClick) {
    const made = make('button', className, text);
    made.type = 'button';
    made.addEventListener('click', onClick);
    return made;
  }

  function turnOf(question) {
    const known = turns.get(question.key);
    if (known) return known;
    const row = make('li', 'own-chat-turn');
    const failed = make('p', 'own-chat-failed', `${words.notSent} `);
    const body = make('div', 'own-chat-answers');
    failed.append(button('own-chat-retry', words.retry, () => client.retry(question.key)));
    row.append(make('h3', 'own-chat-question', question.text), body);
    turns.set(question.key, { row, failed, body });
    return turns.get(question.key);
  }

  function answerOf(item) {
    const known = answers.get(item.key);
    if (known) return known;
    const box = make('div', `own-chat-answer ${item.role}`);
    const text = make('div', 'own-chat-text');
    const rating = make('p', 'own-chat-rating');
    const rate = (value) => () => {
      const now = client.getState().items.find((other) => other.key === item.key);
      if (now?.id) client.rate(now.id, now.rating === value ? null : value);
    };
    const good = button('own-chat-rate', words.good, rate('up'));
    const bad = button('own-chat-rate', words.bad, rate('down'));
    rating.append(good, bad);
    if (item.role === 'agent') box.append(make('b', 'own-chat-author', item.author));
    box.append(text);
    answers.set(item.key, { box, text, rating, good, bad, view: new MarkdownView(text) });
    return answers.get(item.key);
  }

  function put(parent, node, index) {
    if (parent.children[index] !== node) parent.insertBefore(node, parent.children[index] ?? null);
  }

  function drawAnswer(item, canRate) {
    const { box, text, rating, good, bad, view } = answerOf(item);
    if (item.role === 'event') text.textContent = words[item.event] ?? '';
    else view.write(item.text, item.state === 'writing');
    good.setAttribute('aria-pressed', item.rating === 'up');
    bad.setAttribute('aria-pressed', item.rating === 'down');
    if (canRate && item.role === 'assistant' && item.state === 'done') box.append(rating);
    else rating.remove();
    return box;
  }

  function draw() {
    const state = client.getState();
    const shown = turnsOf(state.items);
    shown.forEach(({ question, answers: said }, index) => {
      const { row, failed, body } = turnOf(question);
      if (question.state === 'failed') row.append(failed);
      else failed.remove();
      said.forEach((item, at) => put(body, drawAnswer(item, state.config?.features.rating), at));
      while (body.children.length > said.length) body.lastElementChild.remove();
      put(list, row, index);
    });
    while (list.children.length > shown.length) list.lastElementChild.remove();
    const suggested = shown.length ? [] : (state.config?.starters ?? []);
    if (starters.children.length !== suggested.length) {
      starters.replaceChildren(
        ...suggested.map((text) => {
          const row = make('li', '');
          row.append(button('own-chat-starter', text, () => client.send(text)));
          return row;
        }),
      );
    }
    status.textContent = statusOf(state);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    client.send(field.value);
    field.value = '';
  });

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
