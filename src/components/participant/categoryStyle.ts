import type { CategoryColor, CategoryKind } from '@/lib/types'

export const CATEGORY_STYLE: Record<CategoryColor, { box: string; ribbon: string; paper: string; text: string }> = {
  red: { box: '#B52C36', ribbon: '#E8BF67', paper: 'wrap-paper-red', text: 'text-creme' },
  green: { box: '#438A57', ribbon: '#B52C36', paper: 'wrap-paper-green', text: 'text-white' },
  gold: { box: '#E8BF67', ribbon: '#B52C36', paper: 'wrap-paper-gold', text: 'text-tinta' },
  pine: { box: '#183D2C', ribbon: '#E8BF67', paper: 'wrap-paper-pine', text: 'text-creme' },
}

export const KIND_LABEL: Record<CategoryKind, { emoji: string; tagline: string }> = {
  bem: { emoji: '😇', tagline: 'Presente de verdade, com carinho.' },
  onca: { emoji: '🐆', tagline: 'Quanto mais inútil, melhor.' },
  tradicional: { emoji: '🎁', tagline: 'O clássico que nunca falha.' },
  custom: { emoji: '✨', tagline: 'Invenção da família.' },
}
