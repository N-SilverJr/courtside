import { ButtonLink } from '@/components/common/Button';
import { EmptyState } from '@/components/common/States';

export default function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      description="That page doesn't exist. It may have moved, or the link may be wrong."
      action={<ButtonLink to="/" size="sm" variant="primary">Back to home</ButtonLink>}
    />
  );
}
