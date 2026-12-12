import type { PlayerCard } from '@/stores/playerStore';

export function cardImageRefs(card: PlayerCard): (string | undefined)[] {
  const q =
    card.kind === 'step'
      ? card.step.type === 'sequence' || card.step.type === 'checkpoint'
        ? undefined
        : card.step.question
      : card.question;
  const sign = card.kind === 'step' && 'sign' in card.step ? card.step.sign : undefined;
  return [
    sign?.imageRef,
    q && 'stemImage' in q ? q.stemImage : undefined,
    ...(q?.options ?? []).map((o) => ('imageRef' in o ? o.imageRef : undefined)),
  ];
}
