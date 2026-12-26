import { EmptyState, FlowScreen } from '@/ui';
import { leave } from '@/features/navigation';

export default function NotFoundScreen() {
  return (
    <FlowScreen title="Wrong turn">
      <EmptyState scene="wrong" title="This page does not exist" body="The link may be old. Your log is safe." actionLabel="Back to MileSnap" onAction={leave} />
    </FlowScreen>
  );
}
