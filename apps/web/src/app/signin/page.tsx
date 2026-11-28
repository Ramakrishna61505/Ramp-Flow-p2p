'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SignInRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/auth?tab=signin');
  }, [router]);
  return <div className="min-h-screen bg-[var(--bg-page)]" />;
}
