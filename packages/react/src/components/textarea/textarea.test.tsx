import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {axe} from '../../test/axe';
import {Field} from '../field';
import {Textarea} from './textarea';

describe('Textarea', () => {
  it('accepts multi-line text', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Notes" />);
    await user.type(screen.getByRole('textbox'), 'a{Enter}b');
    expect(screen.getByRole('textbox')).toHaveValue('a\nb');
  });
  it('shows the invalid state', () => {
    render(<Textarea aria-label="n" invalid />);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });
  it('is disabled and forwards its ref', () => {
    const ref = {current: null as HTMLTextAreaElement | null};
    render(<Textarea aria-label="n" disabled ref={ref} />);
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(ref.current).toBeInstanceOf(HTMLTextAreaElement);
  });
  it('is labelled, described and marked invalid and required by its Field', () => {
    render(
      <Field label="Notes" hint="Markdown works." error="Write at least one line." required>
        <Textarea />
      </Field>,
    );
    const el = screen.getByRole('textbox', {name: 'Notes'});
    expect(el).toHaveAccessibleDescription('Markdown works. Write at least one line.');
    expect(el).toHaveAttribute('aria-invalid', 'true');
    expect(el).toBeRequired();
  });
  it('has no axe violations', async () => {
    const {container} = render(<Textarea aria-label="Notes" />);
    expect(await axe(container)).toHaveNoViolations();
  });
});
