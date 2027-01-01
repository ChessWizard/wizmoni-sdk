import { createDemo } from '@wizmoni/sdk/demo';

const yours = { apiUrl: '', bot: '', publishableKey: '' };

/** Until you fill in your own three values, a demo in the page answers. */
export const connection = yours.apiUrl ? yours : createDemo();
