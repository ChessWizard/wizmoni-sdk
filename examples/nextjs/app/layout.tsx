import { WizmoniChat } from '@wizmoni/sdk/react';
import type { ReactNode } from 'react';

const { WIZMONI_API_URL = '', WIZMONI_BOT = '', WIZMONI_PUBLISHABLE_KEY = '' } = process.env;

export const metadata = { title: 'Acme lamps' };

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <WizmoniChat apiUrl={WIZMONI_API_URL} bot={WIZMONI_BOT} publishableKey={WIZMONI_PUBLISHABLE_KEY} sessionUrl="/api/wizmoni-session" preset="minimal" />
      </body>
    </html>
  );
}
