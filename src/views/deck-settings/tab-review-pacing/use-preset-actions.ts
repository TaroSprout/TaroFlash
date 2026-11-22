import { computed, ref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import {
  useDeletePresetMutation,
  useSaveDeckPacingMutation,
  useUpsertPresetMutation
} from '@/api/review-pacing'
import { useMemberDecksQuery } from '@/api/decks'
import { useAlert } from '@/composables/alert'
import { usePrompt } from '@/composables/prompt'
import { useNoticeStore } from '@/stores/notice-store'
import type { DeckEditor } from '@/composables/deck'
import type { PacingFields } from './use-pacing-fields'

// A wrapper rather than `T | undefined` because delete resolves to void — a bare
// undefined can't distinguish success from failure there.
type WriteResult<T> = { ok: true; data: T } | { ok: false }

type PresetWriteFailure = 'fork-failed' | 'push-failed' | 'rename-failed' | 'delete-failed'

export type PresetActions = {
  // The system preset is shared app-wide, so it can only be forked — never
  // renamed, edited or deleted.
  is_system_preset: ComputedRef<boolean>
  has_overrides: ComputedRef<boolean>
  busy: Ref<boolean>
  onFork: () => Promise<void>
  onPush: () => Promise<void>
  onRename: () => Promise<void>
  onDelete: () => Promise<void>
}

export const presetActionsKey: InjectionKey<PresetActions> = Symbol('preset-actions')

/**
 * Preset lifecycle actions for the Review Pacing tab — fork, push, rename,
 * delete. Push is global and confirmed, never per-field, since it rewrites
 * the preset every following deck reads from.
 */
export function usePresetActions(pacing: PacingFields, editor: DeckEditor): PresetActions {
  const { draft, rebase } = editor
  const deck = editor.deck!

  const alert = useAlert()
  const prompt = usePrompt()
  const notice = useNoticeStore()

  const upsert_mutation = useUpsertPresetMutation()
  const delete_mutation = useDeletePresetMutation()
  const save_pacing_mutation = useSaveDeckPacingMutation()
  const decks_query = useMemberDecksQuery()

  const busy = ref(false)

  const is_system_preset = computed(() => !!pacing.selected_preset.value?.is_system)
  const has_overrides = computed(() => pacing.override_count.value > 0)

  // Blast radius for the global actions. Excludes the deck being edited — the
  // user can already see what happens to it, so the count is only interesting
  // as "what else does this touch".
  const other_follower_count = computed(() => {
    const id = pacing.selected_preset.value?.id

    if (!id) return 0

    return (decks_query.data.value ?? []).filter(
      (other) => other.review_pacing_preset_id === id && other.id !== deck.id
    ).length
  })

  /** Saves the deck's current values as a brand-new preset and follows it. */
  async function onFork() {
    const name = await prompt.ask({
      title: 'deck.settings-modal.review-pacing.fork-prompt-title',
      message: 'deck.settings-modal.review-pacing.fork-prompt-message',
      label: 'deck.settings-modal.review-pacing.name-label',
      placeholder: 'deck.settings-modal.review-pacing.name-placeholder',
      confirmLabel: 'deck.settings-modal.review-pacing.fork-prompt-confirm'
    }).response

    if (!name) return

    const created = await runWrite(
      () => upsert_mutation.mutateAsync({ name, ...pacing.resolved_pacing.value }),
      'fork-failed'
    )

    if (!created.ok) return

    // The new preset holds these values, so the overrides that produced it are noise.
    draft.review_pacing_preset_id = created.data.id
    pacing.resetAllOverrides()

    const linked = await persistPacing('fork-failed')

    if (!linked.ok) return

    notice.success('toast.success.preset-created')
  }

  /** Promotes the deck's overrides into the followed preset — hits every deck on it. */
  async function onPush() {
    const preset = pacing.selected_preset.value

    if (!preset || preset.is_system) return

    const confirmed = await alert.warn({
      title: 'alert.push-preset.title',
      message: {
        key: 'alert.push-preset.message',
        params: { name: preset.name, count: other_follower_count.value }
      },
      confirmLabel: 'alert.push-preset.confirm'
    }).response

    if (!confirmed) return

    const saved = await runWrite(
      () =>
        upsert_mutation.mutateAsync({
          id: preset.id,
          name: preset.name,
          ...pacing.resolved_pacing.value
        }),
      'push-failed'
    )

    if (!saved.ok) return

    // Persist the clear, not stage it: a refresh before Save would resurrect the promoted overrides.
    pacing.resetAllOverrides()
    const cleared = await persistPacing('push-failed')

    if (!cleared.ok) return

    notice.success('toast.success.preset-updated')
  }

  async function onRename() {
    const preset = pacing.selected_preset.value

    if (!preset || preset.is_system) return

    const name = await prompt.ask({
      title: 'deck.settings-modal.review-pacing.rename-prompt-title',
      label: 'deck.settings-modal.review-pacing.name-label',
      initialValue: preset.name,
      confirmLabel: 'deck.settings-modal.review-pacing.rename-prompt-confirm'
    }).response

    if (!name || name === preset.name) return

    const saved = await runWrite(
      () => upsert_mutation.mutateAsync({ id: preset.id, name, ...pacing.resolved_pacing.value }),
      'rename-failed'
    )

    if (!saved.ok) return

    notice.success('toast.success.preset-renamed')
  }

  async function onDelete() {
    const preset = pacing.selected_preset.value

    if (!preset || preset.is_system) return

    const confirmed = await alert.warn({
      title: 'alert.delete-preset.title',
      message: {
        key: 'alert.delete-preset.message',
        params: { name: preset.name, count: other_follower_count.value }
      },
      confirmLabel: 'alert.delete-preset.confirm',
      confirmAudio: 'card.delete'
    }).response

    if (!confirmed) return

    const deleted = await runWrite(() => delete_mutation.mutateAsync(preset.id), 'delete-failed')

    if (!deleted.ok) return

    // The server already dropped the link, so mirror it or Save writes the dead id back.
    draft.review_pacing_preset_id = null

    const unlinked = await persistPacing('delete-failed')

    if (!unlinked.ok) return

    notice.success('toast.success.preset-deleted')
  }

  /**
   * Flushes the draft's pacing slice — preset link + override bag — on its own,
   * then rebases just those keys so the modal doesn't report them as unsaved.
   * The rest of the draft stays staged and dirty, landing on Save as usual.
   */
  function persistPacing(error_key: PresetWriteFailure) {
    return runWrite(async () => {
      await save_pacing_mutation.mutateAsync({
        deck_id: deck.id,
        review_pacing_preset_id: draft.review_pacing_preset_id,
        overrides: { ...draft.pacing_overrides }
      })
      rebase(['review_pacing_preset_id', 'pacing_overrides'])
    }, error_key)
  }

  /** Runs a preset write under the shared busy flag, surfacing failures as a notice. */
  async function runWrite<T>(
    write: () => Promise<T>,
    error_key: PresetWriteFailure
  ): Promise<WriteResult<T>> {
    busy.value = true
    try {
      return { ok: true, data: await write() }
    } catch {
      notice.error(`toast.error.preset-${error_key}`)
      return { ok: false }
    } finally {
      busy.value = false
    }
  }

  return { is_system_preset, has_overrides, busy, onFork, onPush, onRename, onDelete }
}
