import type {Demo} from '../../demo';
import {Button} from '../button';
import {Checkbox} from './checkbox';

export const demos: Demo[] = [
  {
    title: 'Basic',
    render: () => (
      <div style={{display: 'grid', gap: 'var(--s3)'}}>
        <Checkbox label="Replies" defaultChecked />
        <Checkbox label="Mentions" />
        <Checkbox label="Billing (locked)" disabled />
      </div>
    ),
  },
  {
    title: 'Indeterminate',
    render: () => <Checkbox label="Select all" checked="indeterminate" onCheckedChange={() => {}} />,
  },
  {
    title: 'In a form',
    description: 'With a name, a checked box sends name=on. Reset puts every box back to where it started.',
    render: () => (
      <form
        style={{display: 'grid', gap: 'var(--s3)', justifyItems: 'start'}}
        aria-label="Email topics"
        onSubmit={(e) => e.preventDefault()}
      >
        <Checkbox name="updates" label="Updates" defaultChecked />
        <Checkbox name="offers" label="Offers" />
        <Button variant="line" type="reset">
          Reset
        </Button>
      </form>
    ),
  },
];
