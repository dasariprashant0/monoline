import type {Demo} from '../../demo';
import {Button} from '../button';
import {RadioGroup, RadioGroupItem} from './radio-group';

export const demos: Demo[] = [
  {
    title: 'Basic',
    render: () => (
      <RadioGroup aria-label="Plan" defaultValue="monthly">
        <RadioGroupItem value="monthly" label="Monthly" />
        <RadioGroupItem value="yearly" label="Yearly" />
      </RadioGroup>
    ),
  },
  {
    title: 'Horizontal',
    render: () => (
      <RadioGroup aria-label="Size" orientation="horizontal" defaultValue="m">
        <RadioGroupItem value="s" label="S" />
        <RadioGroupItem value="m" label="M" />
        <RadioGroupItem value="l" label="L" />
      </RadioGroup>
    ),
  },
  {
    title: 'In a form',
    description:
      'With a name, the group sends name=value for the chosen radio. Reset puts it back to where it started.',
    render: () => (
      <form
        style={{display: 'grid', gap: 'var(--s3)', justifyItems: 'start'}}
        aria-label="Billing"
        onSubmit={(e) => e.preventDefault()}
      >
        <RadioGroup aria-label="Billing period" name="period" defaultValue="month">
          <RadioGroupItem value="month" label="Every month" />
          <RadioGroupItem value="year" label="Every year" />
        </RadioGroup>
        <Button variant="line" type="reset">
          Reset
        </Button>
      </form>
    ),
  },
];
