import {useState} from 'react';
import type {Demo} from '../../demo';
import {BlockLogin} from './block-login';
import {Link} from '../link';

function SignIn() {
  const [status, setStatus] = useState('');
  return (
    <>
      <BlockLogin
        description="Use the email you signed up with."
        footer={
          <>
            <Link href="#">Forgot your password?</Link>
            <Link href="#">Create an account</Link>
          </>
        }
        onSubmit={({email}) => setStatus(`Signed in as ${email}.`)}
      />
      <p role="status">{status}</p>
    </>
  );
}

export const demos: Demo[] = [
  {
    title: 'Sign in',
    description: 'Submit empty to see the validation messages.',
    render: () => <SignIn />,
  },
];
