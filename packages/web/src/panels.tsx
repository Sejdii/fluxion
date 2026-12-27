import type { NoticePanel, Panel } from '@fluxion/insight';
import type { PanelDrawer, ProductSession, ProductWeb } from '@fluxion/insight/web';
import { Fragment, type ReactNode } from 'react';

const NOTICE: PanelDrawer<NoticePanel> = {
  body: ({ tone, text }) => (
    <div className={`notice notice-${tone}`} role="note">
      <p>{text}</p>
    </div>
  ),
};

function drawerOf({ panels }: ProductWeb, { kind }: Panel): PanelDrawer {
  const drawers: Record<string, PanelDrawer> = { notice: NOTICE as PanelDrawer, ...panels };
  return Object.hasOwn(drawers, kind) ? (drawers[kind] as PanelDrawer) : {};
}

interface PanelsProps {
  panels: readonly Panel[] | undefined;
  product: ProductWeb;
}

function drawn(panels: readonly Panel[] | undefined, draw: (panel: Panel) => ReactNode) {
  return panels?.map((panel, index) => <Fragment key={`${panel.kind}-${index}`}>{draw(panel)}</Fragment>);
}

export function PanelChips({ panels, product }: PanelsProps) {
  return <>{drawn(panels, (panel) => drawerOf(product, panel).chip?.(panel))}</>;
}

export function PanelBodies({ panels, product }: PanelsProps) {
  return <>{drawn(panels, (panel) => drawerOf(product, panel).body?.(panel))}</>;
}

export function PanelStrips({
  panels,
  session,
}: Pick<PanelsProps, 'panels'> & { session: ProductSession | undefined }) {
  const strips = session?.strips ?? {};
  return (
    <>
      {drawn(panels, (panel) => {
        const Strip = Object.hasOwn(strips, panel.kind) ? strips[panel.kind] : undefined;
        return Strip ? <Strip panel={panel} /> : null;
      })}
    </>
  );
}
