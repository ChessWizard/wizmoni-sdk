import type { Field, Operation, Words } from '../manifest';

const isEmpty = (value: unknown) => value === undefined || value === null || value === '' || (typeof value === 'object' && !Array.isArray(value) && !Object.keys(value).length);

/** What a call is given, in the order the method takes it. Fields nobody filled in are left out. */
export function argumentsOf({ args }: Pick<Operation, 'args'>, values: Record<string, unknown>): unknown[] {
  const given = args.map((arg) => (typeof arg === 'string' ? values[arg] : Object.fromEntries(arg.filter((name) => !isEmpty(values[name])).map((name) => [name, values[name]]))));
  while (given.length && isEmpty(given.at(-1))) given.pop();
  return given;
}

/** The values a form starts with. */
export const samplesOf = (fields: readonly Field[], language: keyof Words = 'en'): Record<string, unknown> =>
  Object.fromEntries(fields.filter((field) => field.sample !== undefined).map((field) => [field.name, (language === 'en' ? undefined : field.sampleIn?.[language]) ?? field.sample]));
