export {}

declare module '@/overlay' {
  interface ModalRegistry {
    feedback: { props: Record<string, never>; result: unknown }
  }
}
