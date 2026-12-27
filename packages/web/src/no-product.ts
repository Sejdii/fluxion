import type { ProductWeb } from '@fluxion/insight/web';

export const NO_PRODUCT: ProductWeb = { groupId: '', countHeader: 'n', countStat: 'n', partialLabel: 'partial' };

export function productOf(products: readonly ProductWeb[], group: string | null): ProductWeb {
  return products.find((product) => product.groupId === group) ?? NO_PRODUCT;
}
