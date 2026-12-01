import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PushPromotionsPage from '@/app/(admin)/push-promotions/page';
import { api, ApiError } from '@/lib/api';

const campusId = '11111111-1111-4111-8111-111111111111';

vi.mock('@/lib/session', () => ({
  useSession: () => ({
    isSuperAdmin: true,
    campuses: [{ id: campusId, name: 'Venite University', active: true }],
    campusName: (id: string) => id === campusId ? 'Venite University' : '—',
  }),
}));

vi.mock('@/components/ui/Toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));

describe('push promotions', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('requires audience review and reuses the send key after a failed request', async () => {
    vi.stubGlobal('React', React);
    const queue = vi.spyOn(api, 'queuePushPromotion')
      .mockRejectedValueOnce(new ApiError('Request timed out.', 'TIMEOUT', 504))
      .mockResolvedValueOnce({ data: { id: 'promotion-id', queuedCount: 3 } });
    const client = new QueryClient();

    render(<QueryClientProvider client={client}><PushPromotionsPage /></QueryClientProvider>);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Lunch offers' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Browse today’s menu.' } });
    const review = screen.getByRole('button', { name: 'Review promotion' });
    expect(review).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Audience'), { target: { value: campusId } });
    fireEvent.click(review);
    expect(queue).not.toHaveBeenCalled();

    const confirm = await screen.findByRole('button', { name: 'Queue promotion' });
    fireEvent.click(confirm);
    expect(await screen.findByRole('alert')).toHaveTextContent('Request timed out.');
    fireEvent.click(confirm);
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Queued for 3 customers.'));
    expect(queue).toHaveBeenCalledTimes(2);
    expect(queue.mock.calls[1]).toEqual(queue.mock.calls[0]);
    expect(queue.mock.calls[0][0]).toEqual({ campusId, title: 'Lunch offers', body: 'Browse today’s menu.' });
  });
});
