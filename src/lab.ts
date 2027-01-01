import { Wizmoni } from './client';
import { runLab } from './core/lab/run';
import { VERSION } from './core/version';
import { botsLab } from './features/bots/lab/scene';

/** Starts the simulator of this version in a page of its own, beside `chat.js`. The console of wizmoni holds the other end of the port. */
export const start = (port: MessagePort): void => runLab(port, VERSION, [botsLab(Wizmoni)]);
