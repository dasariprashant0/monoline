import type {Demo} from '../../demo';
import {Button} from '../button';
import {Switch} from './switch';

export const demos: Demo[] = [
  {
    title: 'Basic',
    render: () => (
      <div style={{display: 'grid', gap: 'var(--s3)'}}>
        <Switch label="Launch at login" defaultChecked />
        <Switch label="Weekly digest" />
        <Switch label="Locked" disabled />
      </div>
    ),
  },
  {
    title: 'In a form',
    description: 'With a name, the switch sends name=on while it is on. Reset puts it back to where it started.',
    render: () => (
      <form
        style={{display: 'grid', gap: 'var(--s3)', justifyItems: 'start'}}
        aria-label="Notifications"
        onSubmit={(e) => e.preventDefault()}
      >
        <Switch name="news" label="Product news" defaultChecked />
        <Switch name="tips" label="Tips" />
        <Button variant="line" type="reset">
          Reset
        </Button>
      </form>
    ),
  },
];
