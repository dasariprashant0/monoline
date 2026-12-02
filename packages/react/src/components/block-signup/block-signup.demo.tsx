import {useState} from 'react';
import type {Demo} from '../../demo';
import {BlockSignup} from './block-signup';
import {Link} from '../link';

function SignUp() {
  const [status, setStatus] = useState('');
  return (
    <>
      <BlockSignup
        description="It takes a minute."
        footer={
          <span>
            Already have an account? <Link href="#">Sign in</Link>
          </span>
        }
        onSubmit={({email}) => setStatus(`Account created for ${email}.`)}
      />
      <p role="status">{status}</p>
    </>
  );
}

export const demos: Demo[] = [
  {
    title: 'Create an account',
    description: 'Submit empty to see the validation messages.',
    render: () => <SignUp />,
  },
];
