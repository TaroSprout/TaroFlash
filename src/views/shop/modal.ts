export {}

declare module '@/overlay' {
  interface ModalRegistry {
    shop: { props: Record<string, never>; result: unknown }
  }
}
