import type { Wizmoni } from '../../../client';
import type { LabCheck } from '../../../core/lab/run';
import type { Product, WidgetPart } from '../../../core/manifest';
import { chatChecks, faceChecks, versionChecks } from './chat-checks';
import { serverChecks } from './server-checks';

/** Goes through everything the manifest of this version says about its bots, and sees whether it is so. */
export function checks(client: typeof Wizmoni, { parts }: Product, version: string): LabCheck[] {
  return [
    ...versionChecks(parts.filter((part): part is WidgetPart => part.kind === 'widget'), version),
    ...parts.flatMap((part) => (part.kind === 'widget' ? chatChecks(part) : part.kind === 'server' ? serverChecks(client, part) : faceChecks(part))),
  ];
}
