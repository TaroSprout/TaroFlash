import { useBuyItemsMutation, type ShopPurchase } from '@/api/shop'

type ShopSyncOptions = {
  member_id: () => string | undefined
  synced: (purchases: ShopPurchase[]) => void
}

const SIGNED_OUT = new Error('signed_out')

export function useShopSync({ member_id, synced }: ShopSyncOptions) {
  const buy = useBuyItemsMutation(synced)

  async function send(purchases: ShopPurchase[]): Promise<void> {
    const buyer = member_id()

    if (!buyer) throw SIGNED_OUT

    await buy.mutateAsync({ member_id: buyer, purchases })
  }

  return { sending: buy.isLoading, send }
}
