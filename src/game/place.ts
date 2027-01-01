export type TablePlace =
  | Readonly<{ at: 'table'; box_id?: string }>
  | Readonly<{ at: 'box'; box_id: string }>

export type Place =
  | Readonly<{ at: 'start' }>
  | TablePlace
  | Readonly<{ at: 'session'; box_id: string }>
