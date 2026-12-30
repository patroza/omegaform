/** What the server says about a post. */
export interface Answer {
  /** What people typed, for drawing the page again. Without the secrets. */
  readonly values?: unknown
  readonly errors: ReadonlyArray<Refused>
}

/** One error as people read it. An empty `path` is about the whole form. */
export interface Refused {
  readonly path: string
  readonly message: string
}
