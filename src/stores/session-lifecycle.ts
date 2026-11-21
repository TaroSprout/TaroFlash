type LifecycleHandler = () => void

const signed_in_handlers: LifecycleHandler[] = []
const reset_handlers: LifecycleHandler[] = []
const new_account_handlers: LifecycleHandler[] = []
let resolve_destination: () => string | null = () => null

function subscribe(handlers: LifecycleHandler[], handler: LifecycleHandler): () => void {
  handlers.push(handler)

  return () => {
    const index = handlers.indexOf(handler)
    if (index !== -1) handlers.splice(index, 1)
  }
}

function runHandlers(handlers: LifecycleHandler[]): void {
  for (const handler of handlers) handler()
}

export function onSessionSignedIn(handler: LifecycleHandler): () => void {
  return subscribe(signed_in_handlers, handler)
}

export function onSessionReset(handler: LifecycleHandler): () => void {
  return subscribe(reset_handlers, handler)
}

export function onNewAccount(handler: LifecycleHandler): () => void {
  return subscribe(new_account_handlers, handler)
}

export function setSignedInDestination(resolver: () => string | null): void {
  resolve_destination = resolver
}

export function runSignedInHandlers(): void {
  runHandlers(signed_in_handlers)
}

export function runSessionResetHandlers(): void {
  runHandlers(reset_handlers)
}

export function runNewAccountHandlers(): void {
  runHandlers(new_account_handlers)
}

export function resolveSignedInDestination(): string | null {
  return resolve_destination()
}
