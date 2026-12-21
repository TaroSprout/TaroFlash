export function givenByName<T>(by_name: ReadonlyMap<string, T>, name: string, source: string): T {
  const given = by_name.get(name)

  if (given === undefined) throw new Error(`${source} ${name}, which the engine was not given`)

  return given
}
