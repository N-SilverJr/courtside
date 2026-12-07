import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate } from 'react-router';
import { AuthLayout, FieldError, FormError, friendlyAuthError } from '@/components/auth/AuthLayout';
import { GoogleButton } from '@/components/auth/GoogleButton';
import { Button } from '@/components/common/Button';
import { Field, TextInput } from '@/components/common/Inputs';
import { appUrl, supabase } from '@/lib/supabase';
import { useAuth } from '@/stores/authStore';
import { useFavourites } from '@/stores/favouritesStore';

interface Form { email: string; password: string; confirm: string }

export default function SignupPage() {
  const status = useAuth((s) => s.status);
  const navigate = useNavigate();
  const localCount = useFavourites((s) => s.items.length);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<Form>();

  if (status === 'signed-in' && !sentTo) return <Navigate to="/favourites" replace />;

  const onSubmit = async (f: Form) => {
    setError(null);
    const { data, error: e } = await supabase!.auth.signUp({
      email: f.email.trim(),
      password: f.password,
      options: { emailRedirectTo: appUrl('/login?confirmed=1') },
    });
    if (e) return setError(friendlyAuthError(e.message));
    if (data.session) navigate('/favourites', { replace: true });
    else setSentTo(f.email.trim());
  };

  if (sentTo) {
    return (
      <AuthLayout title="Check your email">
        <div className="flex gap-3 text-sm">
          <MailCheck className="size-5 shrink-0 text-court-ok" aria-hidden />
          <p className="text-court-muted">
            We sent a confirmation link to <span className="font-semibold text-court-text">{sentTo}</span>. Open it to activate your account, then sign in.
            {localCount > 0 && ` Your ${localCount} favourite${localCount === 1 ? '' : 's'} on this device will be added to your account when you sign in.`}
          </p>
        </div>
        <p className="mt-4 text-xs text-court-faint">Didn't get it? Check spam, or wait a minute and sign up again with the same email.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Create account"
      subtitle={localCount > 0 ? `Your ${localCount} favourite${localCount === 1 ? '' : 's'} on this device will be saved to your account.` : 'Follow teams and players on every device.'}
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Sign in</Link></>}
    >
      <GoogleButton onError={setError} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormError message={error} />
        <Field label="Email" htmlFor="email">
          <TextInput id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={!!errors.email} {...register('email', { required: 'Enter your email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' } })} />
          <FieldError message={errors.email?.message} />
        </Field>
        <Field label="Password" htmlFor="password" hint="At least 8 characters.">
          <TextInput id="password" type="password" autoComplete="new-password" aria-invalid={!!errors.password} {...register('password', { required: 'Choose a password', minLength: { value: 8, message: 'Use at least 8 characters' } })} />
          <FieldError message={errors.password?.message} />
        </Field>
        <Field label="Confirm password" htmlFor="confirm">
          <TextInput id="confirm" type="password" autoComplete="new-password" aria-invalid={!!errors.confirm} {...register('confirm', { validate: (v) => v === getValues('password') || 'Passwords don’t match' })} />
          <FieldError message={errors.confirm?.message} />
        </Field>
        <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Creating account…' : 'Create account'}</Button>
      </form>
    </AuthLayout>
  );
}
