import { MailCheck } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { AuthLayout, FieldError, FormError, friendlyAuthError } from '@/components/auth/AuthLayout';
import { Button } from '@/components/common/Button';
import { Field, TextInput } from '@/components/common/Inputs';
import { appUrl, supabase } from '@/lib/supabase';

export default function ResetPasswordPage() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ email: string }>();

  const onSubmit = async ({ email }: { email: string }) => {
    setError(null);
    const { error: e } = await supabase!.auth.resetPasswordForEmail(email.trim(), { redirectTo: appUrl('/update-password') });
    // Rate limits are worth reporting; anything else gets the same neutral message
    // so the form doesn't reveal which emails have accounts.
    if (e && /rate limit|too many/i.test(e.message)) return setError(friendlyAuthError(e.message));
    setSent(true);
  };

  return (
    <AuthLayout title="Reset password" footer={<Link to="/login" className="font-semibold text-court-sky underline decoration-court-sky/40 underline-offset-2 hover:decoration-court-sky">Back to sign in</Link>}>
      {sent ? (
        <div className="flex gap-3 text-sm text-court-muted">
          <MailCheck className="size-5 shrink-0 text-court-ok" aria-hidden />
          <p>If an account exists for that email, we've sent a link to set a new password. It expires after a short time.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <FormError message={error} />
          <Field label="Email" htmlFor="email" hint="We'll email you a link to choose a new password.">
            <TextInput id="email" type="email" autoComplete="email" inputMode="email" {...register('email', { required: 'Enter your email', pattern: { value: /^\S+@\S+\.\S+$/, message: 'Enter a valid email address' } })} />
            <FieldError message={errors.email?.message} />
          </Field>
          <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Sending…' : 'Send reset link'}</Button>
        </form>
      )}
    </AuthLayout>
  );
}
