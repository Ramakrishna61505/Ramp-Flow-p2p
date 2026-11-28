'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function SignUpRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace('/auth?tab=signup');
  }, [router]);
  return <div className="min-h-screen bg-[var(--bg-page)]" />;
}
