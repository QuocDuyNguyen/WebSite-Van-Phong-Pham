import { SignUp } from '@clerk/react';

export default function Register() {
  return <div className="min-h-screen flex items-center justify-center bg-surface px-4 py-28">
    <SignUp routing="hash" signInUrl="/login" fallbackRedirectUrl="/profile" />
  </div>;
}
