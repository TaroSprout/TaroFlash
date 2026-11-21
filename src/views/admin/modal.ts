export {}

declare module '@/overlay' {
  interface ModalRegistry {
    admin: { props: Record<string, never>; result: unknown }
  }
}
