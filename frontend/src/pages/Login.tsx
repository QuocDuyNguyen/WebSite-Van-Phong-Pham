import { SignIn } from '@clerk/react';

export default function Login() {
  return <div className="min-h-screen flex items-center justify-center bg-surface px-4 py-28">
    <SignIn routing="hash" signUpUrl="/signup" fallbackRedirectUrl="/profile" />
  </div>;
}
