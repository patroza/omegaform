interface Wired {
  readonly id: string
  readonly path: string
  readonly issues: ReadonlyArray<object>
}

/** The attributes of a field's control. Nothing on a right one: the page may have found an error itself. */
export const wired = ({ id, issues, path }: Wired) => {
  const named = { id, name: path }
  return issues.length === 0 ? named : { ...named, "aria-invalid": "true" } as const
}
