export {}

declare module '@/overlay' {
  interface ModalRegistry {
    settings: { props: Record<string, never>; result: unknown }
    'account-access': { props: Record<string, never>; result: unknown }
  }
}
