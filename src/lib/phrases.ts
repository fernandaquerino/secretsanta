import type { MessageKind } from '@/lib/types'

/** Frases padrão. O admin pode adicionar as suas em "Frases engraçadas". */
export const DEFAULT_PHRASES: Record<MessageKind, string[]> = {
  suspense: [
    'Rufem os tambores…',
    'EITA, LÁ VEM BOMBA!',
    'Respira fundo…',
    'Segura o coração, Querino!',
    'O Papai Noel tá suando frio…',
    'Quem será, quem será?',
    'Não vale espiar!',
  ],
  reveal: [
    'Meus pêsames ao seu cartão de crédito.',
    'Boa sorte, guerreiro!',
    'Não vale pedir pra trocar!',
    'Reclamações diretamente com o Papai Noel.',
    'O importante é que pelo menos vai ter comida.',
    'Já pode começar a juntar moedinha.',
    'Segredo de família: bico calado até o dia 25!',
    'Pelo menos não foi meia… ou foi?',
  ],
  invite: ['ATENÇÃO, QUERINO!', 'Seu amigo secreto foi sorteado!', 'Prepare o cartão de crédito!'],
  wishlist_saved: [
    'Cartinha enviada! Agora é torcer pra não ganhar uma meia.',
    'Anotado! O Papai Noel já tá fazendo careta pro preço.',
    'Salvo! Agora é só esperar o milagre de Natal.',
  ],
  empty_wishlist: ['O bonito ainda não decidiu o que quer ganhar. Volte mais tarde!'],
  menu: ['Finalmente chegamos à parte importante deste site.', 'Dieta? Só em janeiro.', 'Quem trouxer farofa ganha moral eterna.'],
  home: [
    'Lembrete: o link é só seu. Não encaminha, hein!',
    'Pode falar alto, é tradição.',
    'Farofa nunca é demais.',
  ],
}

/** Junta frases do admin (habilitadas) com as padrão. */
export function phrasePool(kind: MessageKind, custom: Array<{ kind: string; text: string; enabled: boolean }>): string[] {
  const mine = custom.filter((m) => m.kind === kind && m.enabled).map((m) => m.text)
  return mine.length ? [...mine, ...DEFAULT_PHRASES[kind]] : DEFAULT_PHRASES[kind]
}

export function pick<T>(items: T[], rand: () => number = Math.random): T {
  return items[Math.floor(rand() * items.length)]!
}
