import { Wizmoni, isApiError } from '@wizmoni/sdk';

const [to] = process.argv.slice(2);
const bot = new Wizmoni().bot(process.env.WIZMONI_BOT ?? '');

if (await bot.can('slack', 'notice')) {
  const notice = await bot.slack.notify({
    title: 'Order 1042',
    text: 'Packed and waiting for the courier.',
    tone: 'info',
    fields: [{ label: 'Customer', value: 'Lee' }, { label: 'Items', value: '3' }],
  });
  await bot.slack.update(notice.id, { title: 'Order 1042', text: 'Handed over to the courier.', tone: 'success' });
  console.log('Slack has the notice.');
}

if (to && (await bot.can('whatsapp', 'buttons'))) {
  try {
    await bot.whatsapp.send(
      to,
      {
        type: 'buttons',
        text: 'Your order 1042 is on its way. Is tomorrow a good day for the delivery?',
        buttons: [{ id: 'yes', label: 'Yes' }, { id: 'later', label: 'Another day' }],
      },
      { idempotencyKey: 'order-1042-on-its-way' },
    );
    console.log('WhatsApp has the message.');
  } catch (error) {
    if (!isApiError(error, 'whatsapp_window_closed')) throw error;
    console.log(`${to} has not written in the last 24 hours. Send a template that WhatsApp has approved.`);
  }
}
