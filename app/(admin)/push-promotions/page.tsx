'use client';

import { useState } from 'react';
import { Bell, Send } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select, TextArea, TextField } from '@/components/ui/Inputs';
import { Modal } from '@/components/ui/Modal';
import { Card, PageHeader } from '@/components/ui/Page';
import { api, ApiError } from '@/lib/api';
import { useApiAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';

export default function PushPromotionsPage() {
  const { session, campuses, campusName, isSuperAdmin } = useSession();
  const [audience, setAudience] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [attempt, setAttempt] = useState<{ fingerprint: string; key: string }>();
  const [queuedCount, setQueuedCount] = useState<number>();
  const campusId = isSuperAdmin ? audience : session?.campusId ?? '';
  const audienceName = campusId === 'all' ? 'All active campuses' : campusName(campusId);
  const canReview = Boolean(campusId && title.trim() && body.trim());

  const send = useApiAction(
    (input: { campusId: string | null; title: string; body: string; key: string }) => {
      const { key, ...message } = input;
      return api.queuePushPromotion(message, key);
    },
    {
      onSuccess: (result) => {
        setQueuedCount(result.data.queuedCount);
        setTitle('');
        setBody('');
        setAttempt(undefined);
        setReviewing(false);
      },
    },
  );

  const submit = () => {
    const message = { campusId: campusId === 'all' ? null : campusId, title: title.trim(), body: body.trim() };
    const fingerprint = JSON.stringify(message);
    const key = attempt?.fingerprint === fingerprint ? attempt.key : crypto.randomUUID();
    setAttempt({ fingerprint, key });
    setQueuedCount(undefined);
    send.mutate({ ...message, key });
  };

  return (
    <>
      <PageHeader title="Push promotions" subtitle="Send offers and announcements to customers who opted in." />
      <div className="grid max-w-5xl gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="p-5 sm:p-6">
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            if (canReview && !send.isPending) {
              send.reset();
              setReviewing(true);
            }
          }}>
            {isSuperAdmin ? (
              <Select label="Audience" value={audience} onChange={(event) => setAudience(event.target.value)} required>
                <option value="" disabled>Choose a campus or all campuses</option>
                <option value="all">All active campuses</option>
                {campuses.filter((campus) => campus.active).map((campus) => (
                  <option key={campus.id} value={campus.id}>{campus.name}</option>
                ))}
              </Select>
            ) : (
              <TextField label="Audience" value={audienceName} readOnly />
            )}
            <TextField label="Title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} required />
            <div>
              <TextArea label="Message" value={body} onChange={(event) => setBody(event.target.value)} maxLength={240} required />
              <p className="text-right text-xs text-muted">{body.length}/240</p>
            </div>
            <Button type="submit" disabled={!canReview || send.isPending}>
              <Send className="size-4" /> Review promotion
            </Button>
            {queuedCount !== undefined && (
              <p role="status" className="text-sm text-ink dark:text-white">
                {queuedCount === 0
                  ? 'No customers in this audience had promotional push enabled and a registered device.'
                  : `Queued for ${queuedCount.toLocaleString()} ${queuedCount === 1 ? 'customer' : 'customers'}.`}
              </p>
            )}
          </form>
        </Card>
        <Card className="self-start p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold">Notification preview</h2>
          <div className="rounded-2xl border border-muted/20 bg-surface p-4 dark:bg-ink/40">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted">
              <Bell className="size-4" /> Meal Direct
            </div>
            <p className="break-words text-sm font-semibold">{title.trim() || 'Your title'}</p>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted">{body.trim() || 'Your message'}</p>
          </div>
        </Card>
      </div>
      <Modal open={reviewing} title="Send push promotion?" onClose={() => {
        if (!send.isPending) setReviewing(false);
      }} footer={
        <>
          <Button variant="ghost" disabled={send.isPending} onClick={() => setReviewing(false)}>Back</Button>
          <Button loading={send.isPending} onClick={submit}>Queue promotion</Button>
        </>
      }>
        <p className="text-sm text-muted">Audience · {audienceName}</p>
        <p className="mt-3 break-words font-semibold">{title.trim()}</p>
        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted">{body.trim()}</p>
        {send.isError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {send.error instanceof ApiError ? send.error.message : 'Could not confirm queueing. Try again.'}
          </p>
        )}
      </Modal>
    </>
  );
}
