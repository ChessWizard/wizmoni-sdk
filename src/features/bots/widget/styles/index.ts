import base from './base.css';
import composer from './composer.css';
import dock from './dock.css';
import embedded from './embedded.css';
import face from './face.css';
import panel from './panel.css';
import presets from './presets.css';
import thread from './thread.css';

export const STYLES = [base, face, dock, panel, thread, composer, presets].join('\n');

/** For a chat that stands inside the page instead of above it. */
export const EMBEDDED = embedded;
