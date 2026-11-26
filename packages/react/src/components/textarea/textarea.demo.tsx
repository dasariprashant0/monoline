import type {Demo} from '../../demo';
import {Field} from '../field';
import {Textarea} from './textarea';

export const demos: Demo[] = [
  {
    title: 'Basic',
    render: () => (
      <div style={{maxWidth: 420}}>
        <Textarea aria-label="Notes" placeholder="What happened today?" />
      </div>
    ),
  },
  {
    title: 'In a field',
    description:
      'The Field gives it a label, links the hint and the error with aria-describedby and sets aria-invalid.',
    render: () => (
      <div style={{maxWidth: 320}}>
        <Field label="Notes" hint="Markdown works." error="Write at least one line before you save.">
          <Textarea />
        </Field>
      </div>
    ),
  },
];
