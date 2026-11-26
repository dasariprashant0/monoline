import type {Demo} from '../../demo';
import {Field} from '../field';
import {Input} from './input';

export const demos: Demo[] = [
  {
    title: 'Basic',
    render: () => (
      <div style={{maxWidth: 320}}>
        <Input aria-label="Name" placeholder="Ada Lovelace" />
      </div>
    ),
  },
  {
    title: 'States',
    render: () => (
      <div style={{display: 'grid', gap: 'var(--s3)', maxWidth: 320}}>
        <Input aria-label="Invalid" invalid defaultValue="thirty" />
        <Input aria-label="Disabled" disabled defaultValue="Locked" />
        <Input aria-label="Read only" readOnly defaultValue="v0.3.0" />
        <Input aria-label="Small" size="sm" placeholder="Small" />
      </div>
    ),
  },
  {
    title: 'In a field',
    description:
      'The Field gives it a label, links the hint and the error with aria-describedby and sets aria-invalid.',
    render: () => (
      <div style={{maxWidth: 320}}>
        <Field label="Email" hint="We never share it." error="Enter an email address, like ada@example.com.">
          <Input type="email" defaultValue="ada@" />
        </Field>
      </div>
    ),
  },
];
