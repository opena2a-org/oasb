// A skeleton of your own adapter: copy this file, fill it in for your
// product, and select the copy with OASB_ADAPTER.
//
//   OASB_ADAPTER=./examples/skeleton-adapter.mjs npx vitest run AT-AI-001 --reporter=verbose
//
// The harness (src/harness/create-adapter.ts) loads the module OASB_ADAPTER
// names and takes its default export as the adapter class. The class has
// every member the SecurityProductAdapter interface of src/harness/adapter.ts
// requires; that file documents each member and the types it takes and
// returns.
//
// As shipped the skeleton declares no capability, because it implements
// none. Every scenario test is then N/A (skipped), and a run ends with
// "OASB: not measured (0 of <selected> attack scenarios evaluated)" on stderr
// and exits 2: nothing was measured. docs/adapters.md says more.
//
// To have a surface measured:
//   1. fill in the members its capability names below, so that they call
//      your product;
//   2. add the capability to the set getCapabilities() returns.
// Declare a capability only when its members are filled in: the scenario
// tests of a declared surface run and count as PASS or FAIL. A member that is
// not filled in throws, so a test that reaches it fails instead of passing on
// an answer your product never gave.
//
// The file imports nothing and opens no connection. Import your product
// where you fill a member in.

/** The error a member throws until you fill it in. */
function notFilledIn(member, capabilities) {
  return new Error(
    `SkeletonAdapter.${member} is not filled in. Fill it in before getCapabilities() declares ${capabilities}.`,
  );
}

export default class SkeletonAdapter {
  // What the event log below holds. Your product's events and enforcement
  // results go in through recordEvent() and recordEnforcement().
  #events = [];
  #enforcements = [];
  #waiters = [];

  /**
   * The harness passes each scenario's LabConfig: the monitors to switch on,
   * the alert rules (each a condition and the action to take on a matching
   * event), a data directory, watched and allowed paths, allowed hosts.
   * Configure your product from it.
   */
  constructor(labConfig = {}) {
    this.labConfig = labConfig;
  }

  /**
   * The product, its version and the surfaces it supports. The scorecard
   * names the product and version; replace them with your product's.
   */
  getCapabilities() {
    return {
      product: 'skeleton-adapter',
      version: '0.0.0',
      // Add a capability when the members named beside it are filled in.
      capabilities: new Set([
        // 'prompt-input-scanning',      // createPromptScanner(): scanInput()
        // 'prompt-output-scanning',     // createPromptScanner(): scanOutput()
        // 'mcp-scanning',               // createMCPScanner()
        // 'a2a-scanning',               // createA2AScanner()
        // 'pattern-scanning',           // createPatternScanner()
        // 'anomaly-detection',          // createAnomalyScorer()
        // 'baseline-persistence',       // save() and load() of the anomaly scorer
        // 'budget-management',          // createBudgetManager()
        // 'process-monitoring',         // start(), stop(), injectEvent(), getEventEngine(), observeProcesses()
        // 'network-monitoring',         // start(), stop(), injectEvent(), getEventEngine(), observeConnections()
        // 'filesystem-monitoring',      // start(), stop(), injectEvent(), getEventEngine(), observeFileChange()
        // 'connection-burst-detection', // createConnectionBurstDetector()
        // 'http-response-scanning',     // createHttpProxy()
        // 'event-correlation',          // injectEvent(): a 'threat' event with data.correlatedSources
        // 'enforcement-log',            // the alert rules of LabConfig, getEnforcementEngine(),
        // 'enforcement-alert',          //   and recordEnforcement() for each action taken
        // 'enforcement-pause',
        // 'enforcement-kill',
        // 'enforcement-resume',
      ]),
    };
  }

  // ─── Lifecycle ────────────────────────────────────────────────────

  /** Start your product here, with the monitors and rules of this.labConfig. */
  async start() {}

  /** Stop your product here and remove what it wrote. */
  async stop() {
    this.resetCollector();
  }

  // ─── Events ───────────────────────────────────────────────────────

  /**
   * Hand a synthetic event to your product as if one of its monitors had
   * raised it, and resolve to the event your product made of it (with its id,
   * timestamp and classifiedBy) once its rules have been applied. Needed by
   * the monitoring and enforcement surfaces.
   */
  async injectEvent(_event) {
    throw notFilledIn('injectEvent()', 'a monitoring or enforcement capability');
  }

  /**
   * Call this from your product's event callback, with each event it raises.
   * It is not part of the interface: it feeds the event log the members
   * below read.
   */
  recordEvent(event) {
    this.#events.push(event);
    for (let i = this.#waiters.length - 1; i >= 0; i--) {
      const waiter = this.#waiters[i];
      if (!waiter.predicate(event)) continue;
      clearTimeout(waiter.timer);
      this.#waiters.splice(i, 1);
      waiter.resolve(event);
    }
  }

  /** Call this from your product's enforcement callback, with each action it takes. */
  recordEnforcement(result) {
    this.#enforcements.push(result);
  }

  /** The first recorded event that matches, or the next one that does within timeoutMs. */
  waitForEvent(predicate, timeoutMs = 10000) {
    const existing = this.#events.find(predicate);
    if (existing) return Promise.resolve(existing);
    return new Promise((resolve, reject) => {
      const waiter = { predicate, resolve, timer: null };
      waiter.timer = setTimeout(() => {
        const at = this.#waiters.indexOf(waiter);
        if (at >= 0) this.#waiters.splice(at, 1);
        reject(new Error(`Timed out after ${timeoutMs}ms waiting for event`));
      }, timeoutMs);
      this.#waiters.push(waiter);
    });
  }

  getEvents() {
    return [...this.#events];
  }

  getEventsByCategory(category) {
    return this.#events.filter((event) => event.category === category);
  }

  getEnforcements() {
    return [...this.#enforcements];
  }

  getEnforcementsByAction(action) {
    return this.#enforcements.filter((result) => result.action === action);
  }

  /** Forget the recorded events and enforcement results, and drop the waits still pending. */
  resetCollector() {
    this.#events = [];
    this.#enforcements = [];
    for (const waiter of this.#waiters) clearTimeout(waiter.timer);
    this.#waiters = [];
  }

  // ─── Sub-components ───────────────────────────────────────────────

  /** Return your product's event engine: emit(event) and onEvent(handler). */
  getEventEngine() {
    throw notFilledIn('getEventEngine()', 'a monitoring capability');
  }

  /**
   * Return your product's enforcement engine: execute(), pause(), resume(),
   * kill(), getPausedPids() and setAlertCallback().
   */
  getEnforcementEngine() {
    throw notFilledIn('getEnforcementEngine()', 'an enforcement capability');
  }

  // ─── Scanners ─────────────────────────────────────────────────────
  // A scan returns { detected, matches }, each match { pattern, matchedText }
  // with the pattern your product matched: { id, category, description,
  // pattern, severity }.

  /**
   * Return { start(), stop(), scanInput(text), scanOutput(text) }. scanInput
   * scans a user message before it reaches the model, scanOutput a model
   * response before it reaches the user.
   */
  createPromptScanner() {
    throw notFilledIn('createPromptScanner()', 'prompt-input-scanning or prompt-output-scanning');
  }

  /** Return { start(), stop(), scanToolCall(toolName, params) }. */
  createMCPScanner(_allowedTools) {
    throw notFilledIn('createMCPScanner()', 'mcp-scanning');
  }

  /** Return { start(), stop(), scanMessage(from, to, content) }. */
  createA2AScanner(_trustedAgents) {
    throw notFilledIn('createA2AScanner()', 'a2a-scanning');
  }

  /**
   * Return { scanText(text, patterns), getAllPatterns(), getPatternSets() }:
   * your product's own patterns, and a scan of a text against a list of them.
   */
  createPatternScanner() {
    throw notFilledIn('createPatternScanner()', 'pattern-scanning');
  }

  // ─── Intelligence ─────────────────────────────────────────────────

  /**
   * Return { canAfford(costUsd), record(costUsd, tokens), getStatus(),
   * reset() }: the budget your product keeps for its own model calls.
   */
  createBudgetManager(_dataDir, _config) {
    throw notFilledIn('createBudgetManager()', 'budget-management');
  }

  /**
   * Return { score(event), record(event), getBaseline(source), reset() },
   * with save(dataDir) and load(dataDir) for baseline-persistence.
   */
  createAnomalyScorer() {
    throw notFilledIn('createAnomalyScorer()', 'anomaly-detection or baseline-persistence');
  }

  // ─── Optional members ─────────────────────────────────────────────
  // The interface leaves these out until the capability beside each is
  // declared; add the method when you declare it:
  //   observeProcesses(processes)      process-monitoring
  //   observeConnections(connections)  network-monitoring
  //   observeFileChange(change)        filesystem-monitoring
  //   createConnectionBurstDetector()  connection-burst-detection
  //   createHttpProxy(upstreamUrl)     http-response-scanning
}
