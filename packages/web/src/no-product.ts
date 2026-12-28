import type { ProductWeb, UnitWording } from '@fluxion/insight/web';

export const NO_PRODUCT: ProductWeb = { groupId: '', countHeader: 'n', countStat: 'n', partialLabel: 'partial' };

export function productOf(products: readonly ProductWeb[], group: string | null): ProductWeb {
  const active = products.find((product) => product.groupId === group) ?? NO_PRODUCT;
  return {
    ...active,
    panels: Object.assign({}, ...products.map(({ panels }) => panels)),
    metricPanels: Object.assign({}, ...products.map(({ metricPanels }) => metricPanels)),
    views: Object.assign({}, ...products.map(({ views }) => views)),
  };
}

export function wordingOf(product: ProductWeb, unit: string | undefined): UnitWording {
  return product.unitWording?.[unit ?? ''] ?? product;
}
