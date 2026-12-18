export type MarkVariant = 'turnstile' | 'euclidean';

// Change this one value to switch the masthead, footer and tab icon together.
export const ACTIVE_MARK: MarkVariant = 'turnstile';

export function markPath(variant: MarkVariant = ACTIVE_MARK) {
  return `/brand/ci4sci-mark-${variant}.svg`;
}
