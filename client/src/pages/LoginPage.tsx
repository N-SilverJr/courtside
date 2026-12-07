import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { AuthLayout, FieldError, FormError, friendlyAuthError } from '@/components/auth/AuthLayout';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { Button } from '@/components/common/Button';
import { Field, TextInput } from '@/components/common/Inputs';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/stores/authStore';

interface Form { email: string; password: string }

/** Only allow in-app redirects (no open redirect). */
export const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/favourites');

export default function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const status = useAuth((s) => s.status);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>();

  if (status === 'signed-in') return <Navigate to={next} replace />;

  const onSubmit = async (f: Form) => {
    setError(null);
    const { error: e } = await supabase!.auth.signInWithPassword({ email: f.email.trim(), password: f.password });
    if (e) return setError(friendlyAuthError(e.message));
    navigate(next, { replace: true });
  };

  return (
    <AuthLayout
      title="Sign in"
      subtitle={params.get('confirmed') ? 'Your email is confirmed. Sign in to continue.' : 'Sync your favourites and alert settings across devices.'}
      footer={<>New to CourtSide? <Link to="/signup" className="font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Create an account</Link></>}
    >
      <GoogleButton onError={setError} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormError message={error} />
        <Field label="Email" htmlFor="email">
          <TextInput id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email', { required: 'Enter your email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' } })} />
          <FieldError message={errors.email?.message} />
        </Field>
        <Field label="Password" htmlFor="password">
          <TextInput id="password" type="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register('password', { required: 'Enter your password' })} />
          <FieldError message={errors.password?.message} />
        </Field>
        <div className="flex items-center justify-between">
          <Link to="/reset-password" className="text-xs font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Forgot password?</Link>
        </div>
        <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </AuthLayout>
  );
}
