import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const [message, setMessage] = useState('Verifying your email…');
  const [error, setError] = useState('');
  useEffect(() => {
    const token = params.get('token') || window.location.hash.slice(1);
    if (!token) { setError('Verification link is missing.'); return; }
    fetch('/api/auth/verify-email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'Verification failed.'); setMessage(data.message); })
      .catch(reason => setError(reason instanceof Error ? reason.message : 'Verification failed.'));
  }, [params]);
  return <div className="flex min-h-screen items-center justify-center bg-surface p-6"><div className="w-full max-w-md rounded-3xl bg-white p-8 text-center shadow-xl"><h1 className="text-3xl font-bold text-[#1A237E]">Email verification</h1>{error ? <p role="alert" className="mt-4 font-semibold text-red-600">{error}</p> : <p role="status" className="mt-4 text-on-surface-variant">{message}</p>}<Link to="/login" className="mt-6 inline-flex rounded-full bg-primary px-6 py-3 font-bold text-on-primary">Go to sign in</Link></div></div>;
}
