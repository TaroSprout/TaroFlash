type Member = {
  id?: string
  display_name?: string
  description?: string
  created_at?: string
  email?: string
  avatar_url?: string
  role?: MemberRole
  plan?: MemberPlan
  preferences?: MemberPreferences
  cover_config?: MemberCover
  // Deletion deadline. Null/absent = live account. Set = pending deletion, and
  // this is when the purge job may erase it. Only writable server-side.
  delete_at?: string | null
  // Embedded via the `members.plan` FK — null if the plan row is inactive/missing.
  plans?: Pick<PlanLimits, 'deck_limit' | 'cards_per_deck_limit'> | null
}

// The safe, admin-facing shape the member search returns — deliberately no
// role, plan, or billing fields. See public.search_members.
type MemberSearchResult = {
  id: string
  display_name: string
  avatar_url: string | null
  email: string | null
}

type MemberCover = DeckCover & { avatar?: string }

type PlanLimits = {
  id: MemberPlan
  deck_limit: number | null
  cards_per_deck_limit: number | null
}

type MemberPreferences = {
  accessibility?: {
    left_hand?: boolean
  }
  audio?: {
    muted?: boolean
    interface_sounds?: number
    hover_sounds?: number
  }
}

declare type MemberRole = 'user' | 'moderator' | 'admin'
declare type MemberPlan = 'free' | 'paid'
