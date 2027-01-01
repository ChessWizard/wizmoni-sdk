import { Wizmoni } from '@wizmoni/sdk';

/** Stands in for your own sign-in: whoever has the cookie `user` is Lee, everybody else is a visitor. */
const currentUser = (request: Request) => (/(?:^|;\s*)user=/.test(request.headers.get('cookie') ?? '') ? { id: 'u_1042', name: 'Lee', email: 'lee@example.com' } : null);

export const POST = new Wizmoni().bot(process.env.WIZMONI_BOT ?? '').sessions.handler((request) => {
  const user = currentUser(request);
  return user && { user };
});
