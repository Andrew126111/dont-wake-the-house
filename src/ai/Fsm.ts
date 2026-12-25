export interface State<S extends string> {
  enter?(from: S | null): void;
  /** Return another state to move to it. */
  update?(dt: number, elapsed: number): S | void;
  exit?(to: S): void;
}

/** Plain state machine: one current state, explicit transitions, and how long it has been there. */
export class Fsm<S extends string> {
  current: S;
  elapsed = 0;
  onChange: (from: S, to: S) => void = () => {};
  constructor(private states: Record<S, State<S>>, start: S) {
    this.current = start;
    states[start].enter?.(null);
  }
  go(to: S) {
    const from = this.current;
    this.states[from].exit?.(to);
    this.current = to;
    this.elapsed = 0;
    this.onChange(from, to);
    this.states[to].enter?.(from);
  }
  update(dt: number) {
    this.elapsed += dt;
    const next = this.states[this.current].update?.(dt, this.elapsed);
    if (next && next !== this.current) this.go(next);
  }
}
