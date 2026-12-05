'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useApiQuery, useApiAction } from '@/lib/hooks';
import { useSession } from '@/lib/session';
import { ORDER_STATUSES } from '@/lib/types';
import { formatKobo, formatDateTime, formatDate, titleize } from '@/lib/format';
import { PageHeader, Card, Field, AsyncBoundary } from '@/components/ui/Page';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Select, TextArea } from '@/components/ui/Inputs';
import { PermissionAction } from '@/components/admin/Permission';
import { CopyButton } from '@/components/admin/finance/FinanceUI';

function asText(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  try {
    const s = JSON.stringify(v);
    return s === '{}' || s === '[]' ? '' : s;
  } catch {
    return '';
  }
}

export default function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { campusName } = useSession();
  const query = useApiQuery(['order', orderId], () => api.getOrder(orderId));

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [transOpen, setTransOpen] = useState(false);
  const [target, setTarget] = useState<string>('');
  const [transReason, setTransReason] = useState('');
  const [noteOpen, setNoteOpen] = useState(false);
  const [supportNote, setSupportNote] = useState('');
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [escalateReason, setEscalateReason] = useState('');
  const [pickupOpen, setPickupOpen] = useState(false);
  const [pickupReason, setPickupReason] = useState('');

  const invalidate = [['order', orderId], ['orders']];
  const cancel = useApiAction(() => api.cancelOrder(orderId, cancelReason || undefined), {
    invalidate, success: 'Order cancelled.', onSuccess: () => setCancelOpen(false),
  });
  const transition = useApiAction(() => api.transitionOrder(orderId, target, transReason || undefined), {
    invalidate, success: 'Status updated.', onSuccess: () => setTransOpen(false),
  });
  const addNote = useApiAction(() => api.addOrderNote(orderId, { note: supportNote }), {
    invalidate, success: 'Internal note added.', onSuccess: () => { setNoteOpen(false); setSupportNote(''); },
  });
  const completePickup = useApiAction(() => api.completePickupOrder(orderId, pickupReason.trim()), {
    invalidate, success: 'Pickup completed.', onSuccess: () => { setPickupOpen(false); setPickupReason(''); },
  });
  const escalate = useApiAction(() => api.escalateOrder(orderId, { reason: escalateReason }), {
    invalidate, success: 'Issue escalated.', onSuccess: () => { setEscalateOpen(false); setEscalateReason(''); },
  });

  return (
    <>
      <PageHeader title="Order Investigation" backHref="/orders" />
      <AsyncBoundary query={query}>
        {(env) => {
          const o = env.data;
          return (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="p-6 lg:col-span-2">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-xl font-space font-bold text-ink dark:text-white">{o.orderNumber}</h2>
                    <p className="text-xs text-muted font-mono">{o.id}</p>
                  </div>
                  <StatusBadge status={o.orderStatus} />
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                  <Field label="Customer">{o.customerEmail ?? o.customerId}</Field>
                  <Field label="Customer phone">{o.customerPhone ?? 'Not returned'}</Field>
                  <Field label="Vendor">{o.vendorDisplayName}</Field>
                  <Field label="Campus">{campusName(o.campusId)}</Field>
                  <Field label="Payment reference">{o.paymentReference ?? 'Not returned'}</Field>
                  <Field label="Delivery Mode">
                    {o.fulfillmentType === 'pickup' ? 'Pickup' : titleize(o.deliveryMode)}
                  </Field>
                  {o.fulfillmentType === 'pickup' && (
                    <Field label="Pickup code">
                      {o.pickupLocked
                        ? `Locked after ${o.pickupCodeAttempts ?? 5} wrong attempts`
                        : `${o.pickupCodeAttempts ?? 0} wrong attempts`}
                    </Field>
                  )}
                  <Field label="Room number">{o.roomNumber ?? 'None'}</Field>
                  <Field label="Service Date">{formatDate(o.serviceDate)}</Field>
                  <Field label="Total">{formatKobo(o.totalKobo)}</Field>
                  <Field label="Created">{formatDateTime(o.createdAt)}</Field>
                  <Field label="Updated">{formatDateTime(o.updatedAt)}</Field>
                </dl>

                <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mt-6 mb-3">Items</h3>
                {o.items && o.items.length > 0 ? (
                  <ul className="divide-y divide-line">
                    {o.items.map((it) => (
                      <li key={it.id} className="flex items-start justify-between gap-4 py-3">
                        <div>
                          <div className="font-medium text-ink dark:text-white">
                            {it.quantity} × {asText(it.itemName)}
                            {it.unitType ? <span className="text-muted font-normal"> · {titleize(asText(it.unitType))}</span> : null}
                          </div>
                          {it.soupName && <div className="text-xs text-muted">Soup: {asText(it.soupName)}</div>}
                          {it.customization && <div className="text-xs text-muted">{asText(it.customization)}</div>}
                          <div className="text-xs text-muted">{formatKobo(it.unitPriceKobo)} each</div>
                        </div>
                        <div className="font-bold text-ink dark:text-white whitespace-nowrap">{formatKobo(it.lineTotalKobo)}</div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">No items returned for this order.</p>
                )}
              </Card>

              <Card className="p-6 h-fit">
                <h3 className="text-sm font-semibold text-muted uppercase tracking-wider mb-4">Actions</h3>
                <div className="space-y-3">
                  <Button className="w-full" onClick={() => { setTarget(o.orderStatus); setTransOpen(true); }}>
                    Transition Status
                  </Button>
                  {o.fulfillmentType === 'pickup' && o.orderStatus === 'ready' && (
                    <PermissionAction className="w-full" variant="outline" action="order.pickupHandover" onClick={() => setPickupOpen(true)}>
                      Complete pickup (override)
                    </PermissionAction>
                  )}
                  <Button className="w-full" variant="danger" onClick={() => setCancelOpen(true)}>
                    Cancel Order
                  </Button>
                  <CopyButton value={o.id} label="Copy order ID" />
                  <CopyButton value={o.paymentReference} label="Copy payment reference" />
                  <CopyButton value={o.customerEmail ?? o.customerPhone} label="Copy customer contact" />
                  <Button className="w-full" variant="outline" onClick={() => { window.location.href = `/users/${o.customerId}`; }}>
                    Open customer order history
                  </Button>
                  <Button className="w-full" variant="outline" onClick={() => { window.location.href = `/payments?search=${encodeURIComponent(o.paymentReference ?? o.id)}`; }}>
                    Open payment history
                  </Button>
                  <PermissionAction className="w-full" variant="subtle" action="support.note" onClick={() => setNoteOpen(true)}>
                    Add internal note
                  </PermissionAction>
                  <PermissionAction className="w-full" variant="subtle" action="support.escalate" onClick={() => setEscalateOpen(true)}>
                    Escalate issue
                  </PermissionAction>
                </div>
              </Card>
            </div>
          );
        }}
      </AsyncBoundary>

      <Modal
        open={transOpen} onClose={() => setTransOpen(false)} title="Transition Order Status"
        footer={<>
          <Button variant="ghost" onClick={() => setTransOpen(false)}>Cancel</Button>
          <PermissionAction action="order.transition" loading={transition.isPending} disabled={!target} onClick={() => transition.mutate()}>Transition order status</PermissionAction>
        </>}
      >
        <div className="space-y-4">
          <Select label="Target status" value={target} onChange={(e) => setTarget(e.target.value)}>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{titleize(s)}</option>)}
          </Select>
          <TextArea label="Reason (optional)" maxLength={500} value={transReason} onChange={(e) => setTransReason(e.target.value)} />
        </div>
      </Modal>

      <Modal
        open={pickupOpen} onClose={() => setPickupOpen(false)} title="Complete pickup (override)"
        footer={<>
          <Button variant="ghost" onClick={() => setPickupOpen(false)}>Back</Button>
          <PermissionAction action="order.pickupHandover" loading={completePickup.isPending} disabled={pickupReason.trim().length < 3} onClick={() => completePickup.mutate()}>Mark as collected</PermissionAction>
        </>}
      >
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Marks this order as handed over without the customer’s code. Use it when the code is locked or lost and
            you have confirmed the customer collected their food. The reason is recorded in the order history.
          </p>
          <TextArea label="Reason (required)" maxLength={500} value={pickupReason} onChange={(e) => setPickupReason(e.target.value)} />
        </div>
      </Modal>

      <Modal
        open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel Order"
        footer={<>
          <Button variant="ghost" onClick={() => setCancelOpen(false)}>Back</Button>
          <PermissionAction action="order.cancel" variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancel order</PermissionAction>
        </>}
      >
        <TextArea
          label="Reason" maxLength={500} placeholder="Defaults to “Cancelled by admin.”"
          value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}
        />
      </Modal>

      <Modal
        open={noteOpen} onClose={() => setNoteOpen(false)} title="Add internal note"
        footer={<>
          <Button variant="ghost" onClick={() => setNoteOpen(false)}>Cancel</Button>
          <PermissionAction action="support.note" loading={addNote.isPending} disabled={!supportNote.trim()} onClick={() => addNote.mutate()}>Add internal note</PermissionAction>
        </>}
      >
        <TextArea label="Internal note" maxLength={500} value={supportNote} onChange={(e) => setSupportNote(e.target.value)} />
      </Modal>

      <Modal
        open={escalateOpen} onClose={() => setEscalateOpen(false)} title="Escalate issue"
        footer={<>
          <Button variant="ghost" onClick={() => setEscalateOpen(false)}>Cancel</Button>
          <PermissionAction action="support.escalate" loading={escalate.isPending} disabled={!escalateReason.trim()} onClick={() => escalate.mutate()}>Escalate issue</PermissionAction>
        </>}
      >
        <TextArea label="Escalation reason" maxLength={500} value={escalateReason} onChange={(e) => setEscalateReason(e.target.value)} />
      </Modal>
    </>
  );
}
