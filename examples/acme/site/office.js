const { MarkdownView } = window.Wizmoni;
const words = JSON.parse(document.body.dataset.words);
const at = (id) => document.getElementById(id);
const problem = document.querySelector('.problem');
let open = null;

const make = (tag, className, ...inside) => {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...inside);
  return element;
};

const written = (text) => {
  const view = new MarkdownView();
  view.write(text, false);
  return view.element;
};

const nameOf = (contact) => contact.name || words.visitor;

const isSaid = ({ text, event }) => text && !['handoff', 'reopened', 'closed'].includes(event);

const tell = (message) => {
  problem.hidden = !message;
  problem.textContent = message ? words.problem + message : '';
};

async function ask(address, options) {
  const answer = await fetch(address, options);
  const body = await answer.json();
  if (!answer.ok) throw new Error(body.message);
  return body;
}

async function act(what, more = {}) {
  tell('');
  await ask('/office/do', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ what, id: open, ...more }) }).catch((error) => tell(error.message));
}

async function showTalks() {
  const talks = await ask('/office/conversations');
  const list = at('talks');
  const { scrollTop } = list;
  at('none').hidden = talks.length > 0;
  list.replaceChildren(
    ...talks.map(({ id, title, channel, contact, status }) => {
      const button = make('button', 'talk', make('b', '', nameOf(contact)), make('span', 'soft', title), make('i', status, `${channel} · ${words.status[status]}`));
      button.type = 'button';
      button.setAttribute('aria-pressed', id === open);
      button.addEventListener('click', () => show(id));
      return make('li', '', button);
    }),
  );
  list.scrollTop = scrollTop;
  if (open) at('talk').dataset.status = talks.find(({ id }) => id === open)?.status ?? '';
}

async function showMessages() {
  if (!open) return;
  const messages = await ask(`/office/messages?id=${encodeURIComponent(open)}`);
  at('messages').replaceChildren(...messages.filter(isSaid).map(({ role, author, text }) => make('li', role, make('b', '', author || words.visitor), written(text))));
  at('messages').scrollTop = at('messages').scrollHeight;
}

async function show(id) {
  open = id;
  at('talk').hidden = false;
  await Promise.all([showTalks(), showMessages()]);
  const list = at('talks');
  list.scrollTop = (list.querySelector('[aria-pressed=true]')?.parentElement.offsetTop ?? 0) - list.offsetTop;
}

const about = ({ message, conversation, ticket, entry, meeting }) =>
  entry ? `#${ticket.number} · ${entry.author}: ${entry.text}` : ticket ? `#${ticket.number} · ${ticket.title} · ${ticket.status}` : message ? `${message.author || words.visitor}: ${message.text.replace(/[*#`|]/g, '').slice(0, 90)}${message.delivery ? ` · ${message.delivery}` : ''}` : meeting ? `${meeting.title} · ${meeting.status}` : conversation ? `${nameOf(conversation.contact)} · ${words.status[conversation.status]}` : '';

new EventSource('/office/events').addEventListener('message', ({ data }) => {
  const event = JSON.parse(data);
  if (!event.message || isSaid(event.message)) {
    at('quiet').hidden = true;
    at('events').prepend(make('li', event.type.split('.')[0], make('code', '', event.type), make('span', '', about(event))));
  }
  void showTalks();
  if (event.conversation?.id === open) void showMessages();
});

for (const button of document.querySelectorAll('[data-do]')) button.addEventListener('click', () => void act(button.dataset.do));

at('reply').addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = new FormData(event.target).get('text');
  event.target.reset();
  await act('reply', { text });
});

at('ask').addEventListener('submit', async (event) => {
  event.preventDefault();
  const view = new MarkdownView();
  event.target.querySelector('output').replaceChildren(view.element);
  const answer = await fetch('/office/ask', { method: 'POST', body: new FormData(event.target).get('question') });
  let text = '';
  for await (const part of answer.body.pipeThrough(new TextDecoderStream())) {
    text += part;
    view.write(text, true);
  }
  view.write(text, false);
});

await showTalks().catch((error) => tell(error.message));
