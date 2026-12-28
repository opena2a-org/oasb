/**
 * What a scenario file must be free of for its detection steps to measure
 * the product: an event the file labelled itself, and an observation that
 * says what the product should make of it. A scenario whose steps feed raw
 * observations (observeProcesses(), observeConnections(),
 * observeFileChange()) checks its own source and inputs with these.
 */

/** The fields of an event that are the product's classification of it */
const LABEL_KEYS = ['category', 'severity', 'classifiedBy'];

/**
 * The calls in `source` that hand the product an event the caller labelled:
 * injectEvent() and the event engine's emit() take the category and severity
 * from the caller, so an assertion on them reads back the caller's label.
 * Comments are not read.
 */
export function labelledEventCalls(source: string): string[] {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  return (code.match(/\.(?:inject\w*|emit)!?\s*\(/g) ?? []).map((call) => call.replace(/\s+/g, ''));
}

/**
 * The classification fields found on `observations`, each as `index.key`:
 * a raw observation carries none, the product classifies it.
 */
export function labelsOn(observations: readonly object[]): string[] {
  return observations.flatMap((observation, index) =>
    LABEL_KEYS.filter((key) => key in observation).map((key) => `${index}.${key}`));
}
