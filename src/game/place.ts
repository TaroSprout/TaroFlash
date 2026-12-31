export type Place =
  | Readonly<{ at: 'start' }>
  | Readonly<{ at: 'table'; box_id?: string }>
  | Readonly<{ at: 'box'; box_id: string }>
  | Readonly<{ at: 'session'; box_id: string }>
