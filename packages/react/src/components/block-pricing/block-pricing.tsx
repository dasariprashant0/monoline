'use client';
import {forwardRef, useId, useState, type HTMLAttributes, type ReactNode} from 'react';
import {cx} from '../../utils/cx';
import {Badge} from '../badge';
import {Button} from '../button';
import {Container} from '../container';
import {Heading} from '../heading';
import {SegmentedControl} from '../segmented-control';
import type {RenderLink} from '../link';
import {Text} from '../text';

export type PricingInterval = 'monthly' | 'yearly';

export interface PricingTier {
  name: ReactNode;
  description?: ReactNode | undefined;
  /** Shown as written, so include the currency: "$12", "Free", "Talk to us". */
  price: {monthly: ReactNode; yearly: ReactNode};
  features: ReactNode[];
  ctaLabel: ReactNode;
  /** Makes the call to action a link. Without it, it is a button; handle it with `onSelect`. */
  href?: string | undefined;
  /** Marks the tier to pick. Adds a badge with `highlightLabel`. */
  highlighted?: boolean | undefined;
}

interface PricingBase extends Omit<HTMLAttributes<HTMLElement>, 'title' | 'onSelect'> {
  /** Section heading shown above the tiers. */
  title: ReactNode;
  /** Optional muted line under the heading. */
  description?: ReactNode | undefined;
  /** Start on yearly billing. */
  defaultInterval?: PricingInterval | undefined;
  /** Overrides for the built-in English texts (Monthly, Yearly, Billing period, Popular, / month, / year); use it to translate. */
  labels?:
    | Partial<{
        monthly: string;
        yearly: string;
        switcher: string;
        period: Record<PricingInterval, string>;
        highlight: string;
      }>
    | undefined;
  /** Renders a tier's link (the ones with `href`), so a client router can handle the click. Default a plain `<a href>`. */
  renderLink?: RenderLink | undefined;
  /** Outline level of the section title, 1 to 5. Default 2; each tier name is one level lower. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | undefined;
}

/** Props of `BlockPricing`. `onSelect` is required unless every tier links out with `href` (ADR 0019). */
export type BlockPricingProps = PricingBase &
  (
    | {
        /** The plans to compare, each with a name, monthly and yearly price, features and a call to action. */
        tiers: PricingTier[];
        /** Called when a tier's button (one without `href`) is pressed. Required unless every tier has `href`; a tier with neither renders no button. */
        onSelect: (tier: PricingTier, interval: PricingInterval) => void;
      }
    | {
        /** The plans to compare, each with a name, monthly and yearly price, features and a call to action. */
        tiers: (PricingTier & {href: string})[];
        /** Not needed when every tier links out with `href`. */
        onSelect?: undefined;
      }
  );

/** Plan cards with a monthly or yearly switch. Prices are copy you pass in; the block does no maths. */
export const BlockPricing = forwardRef<HTMLElement, BlockPricingProps>(function BlockPricing(
  {
    title,
    description,
    tiers,
    defaultInterval = 'monthly',
    labels,
    renderLink,
    onSelect,
    headingLevel = 2,
    className,
    ...rest
  },
  ref,
) {
  const id = useId();
  const [interval, setInterval] = useState<PricingInterval>(defaultInterval);
  const l = {
    monthly: 'Monthly',
    yearly: 'Yearly',
    switcher: 'Billing period',
    highlight: 'Popular',
    period: {monthly: '/ month', yearly: '/ year'},
    ...labels,
  };
  const sub = Math.min(headingLevel + 1, 6) as 2 | 3 | 4 | 5 | 6;
  return (
    <section ref={ref} className={cx('block-pricing', className)} aria-labelledby={id} {...rest}>
      <Container>
        <div className="block-pricing-head">
          <Heading id={id} level={headingLevel}>
            {title}
          </Heading>
          {description && <Text tone="muted">{description}</Text>}
          <SegmentedControl
            aria-label={l.switcher}
            value={interval}
            onValueChange={(v) => setInterval(v as PricingInterval)}
            options={[
              {value: 'monthly', label: l.monthly},
              {value: 'yearly', label: l.yearly},
            ]}
          />
        </div>
        <ul className="block-pricing-tiers" role="list">
          {tiers.map((tier, i) => (
            <li key={i} className="block-tier" data-highlighted={tier.highlighted || undefined}>
              <div className="block-tier-head">
                <Heading level={sub} size="md">
                  {tier.name}
                </Heading>
                {tier.highlighted && <Badge variant="accent">{l.highlight}</Badge>}
              </div>
              {tier.description && (
                <Text size="sm" tone="muted">
                  {tier.description}
                </Text>
              )}
              <p className="block-tier-price">
                <span className="block-tier-amount">{tier.price[interval]}</span>
                <span className="block-tier-period">{l.period[interval]}</span>
              </p>
              <ul className="block-tier-features" role="list">
                {tier.features.map((f, j) => (
                  <li key={j}>{f}</li>
                ))}
              </ul>
              {tier.href ? (
                <Button asChild variant={tier.highlighted ? 'solid' : 'line'}>
                  {renderLink ? (
                    renderLink({href: tier.href, children: tier.ctaLabel})
                  ) : (
                    <a href={tier.href}>{tier.ctaLabel}</a>
                  )}
                </Button>
              ) : (
                // A JavaScript caller can still omit onSelect: render no button rather than an inert one.
                typeof onSelect === 'function' && (
                  <Button variant={tier.highlighted ? 'solid' : 'line'} onClick={() => onSelect(tier, interval)}>
                    {tier.ctaLabel}
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
});
