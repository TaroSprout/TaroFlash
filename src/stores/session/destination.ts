let resolve_destination: () => string | null = () => null

export function setSignedInDestination(resolver: () => string | null): void {
  resolve_destination = resolver
}

export function resolveSignedInDestination(): string | null {
  return resolve_destination()
}
