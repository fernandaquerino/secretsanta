import { requireParticipantPage } from '@/lib/server/session'
import { myCategories, myWishlist } from '@/lib/server/participant-data'
import { mediaUrl } from '@/lib/server/access'
import { WishlistEditor } from '@/components/participant/WishlistEditor'
import { formatDateLong } from '@/lib/dates'

export const metadata = { title: 'Minha lista de exigências' }

export default async function MyWishlistPage() {
  const { participant, event } = await requireParticipantPage()
  const [items, categories] = await Promise.all([myWishlist(participant.id), myCategories(participant.id)])
  return (
    <div className="pt-6">
      <WishlistEditor
        name={participant.nickname || participant.name}
        initialItems={items.map((i) => ({ ...i, photoUrl: i.hasPhoto ? mediaUrl('wishlist', i.id, i.updatedAt) : null }))}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        initialDontWant={participant.dontWant ?? ''}
        deadline={event.wishlistDeadline ? formatDateLong(event.wishlistDeadline) : null}
      />
    </div>
  )
}
