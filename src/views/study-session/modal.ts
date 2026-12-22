export {}

declare module '@/overlay' {
  interface ModalRegistry {
    'study-session': { props: { deck_ids: string[] }; result: unknown }
  }
}
