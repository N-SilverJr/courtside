import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router';
import { AuthLayout, FieldError, FormError, friendlyAuthError } from '@/components/auth/AuthLayout';
import { Button } from '@/components/common/Button';
import { Field, TextInput } from '@/components/common/Inputs';
import { SkeletonList } from '@/components/common/Skeleton';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/stores/authStore';

interface Form { password: string; confirm: string }

/** Protected: needs the session created by the reset link (or a signed-in user). */
export default function UpdatePasswordPage() {
  const status = useAuth((s) => s.status);
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<Form>();

  if (status === 'loading') return <SkeletonList rows={3} label="Checking your link" />;
  if (status === 'guest') {
    return (
      <AuthLayout title="Link expired" footer={<Link to="/login" className="font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Back to sign in</Link>}>
        <p className="text-sm text-court-muted">This password link is invalid or has expired.</p>
        <Link to="/reset-password" className="mt-4 inline-block text-sm font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Request a new link</Link>
      </AuthLayout>
    );
  }

  const onSubmit = async (f: Form) => {
    setError(null);
    const { error: e } = await supabase!.auth.updateUser({ password: f.password });
    if (e) return setError(friendlyAuthError(e.message));
    useAuth.getState().set({ recovery: false });
    navigate('/settings?password=updated', { replace: true });
  };

  return (
    <AuthLayout title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <FormError message={error} />
        <Field label="New password" htmlFor="password" hint="At least 8 characters.">
          <TextInput id="password" type="password" autoComplete="new-password" {...register('password', { required: 'Choose a password', minLength: { value: 8, message: 'Use at least 8 characters' } })} />
          <FieldError message={errors.password?.message} />
        </Field>
        <Field label="Confirm new password" htmlFor="confirm">
          <TextInput id="confirm" type="password" autoComplete="new-password" {...register('confirm', { validate: (v) => v === getValues('password') || 'Passwords don’t match' })} />
          <FieldError message={errors.confirm?.message} />
        </Field>
        <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save new password'}</Button>
      </form>
    </AuthLayout>
  );
}
