'use client';

import { useId, useRef, useState } from 'react';
import {
  getErrorMessage,
  Household,
  HouseholdInput,
  useCreateHousehold,
  useDeleteHousehold,
  useUpdateHousehold,
} from '@/hooks/useHouseholds';
import { Alert, Badge, Button, EmptyState, Input, Select, Td, Th } from './ui';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { gsap, useGSAP } from '@/lib/gsap';
import { MOTION, prefersReducedMotion } from '@/lib/motion';
import { z } from 'zod';
import { IconHouseholds, IconPencil, IconTrash } from './icons';

const householdSchema = z.object({
  houseNumber: z.string().trim().min(1, 'Enter a house number.'),
  headOfFamily: z.string().trim().min(1, 'Enter the head of family.'),
});

interface Props {
  households: Household[];
  stale?: boolean;
}

interface FormState {
  houseNumber: string;
  headOfFamily: string;
  phone: string;
  address: string;
  status: 'Active' | 'Vacant';
  notes: string;
}

const emptyForm: FormState = {
  houseNumber: '',
  headOfFamily: '',
  phone: '',
  address: '',
  status: 'Active',
  notes: '',
};

function HouseholdForm({
  initial,
  onSubmit,
  onCancel,
  submitting,
  error,
}: {
  initial: FormState;
  onSubmit: (input: HouseholdInput) => void;
  onCancel: () => void;
  submitting: boolean;
  error: string | null;
}) {
  const [form, setForm] = useState<FormState>(initial);
  const id = useId();
  const [fieldErrors, setFieldErrors] = useState<{ houseNumber?: string; headOfFamily?: string }>({});

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = householdSchema.safeParse(form);
    if (!parsed.success) {
      const next: { houseNumber?: string; headOfFamily?: string } = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'houseNumber') next.houseNumber = issue.message;
        if (issue.path[0] === 'headOfFamily') next.headOfFamily = issue.message;
      }
      setFieldErrors(next);
      return;
    }
    setFieldErrors({});
    onSubmit({
      ...parsed.data,
      phone: form.phone.trim() || null,
      address: form.address.trim() || null,
      status: form.status,
      notes: form.notes.trim() || null,
    });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-house`} className="mb-1.5 block text-xs font-medium text-text-secondary">
            House Number <span aria-hidden="true" className="text-danger">*</span>
          </label>
          <Input
            id={`${id}-house`}
            value={form.houseNumber}
            onChange={(e) => {
              setForm({ ...form, houseNumber: e.target.value });
              if (fieldErrors.houseNumber) setFieldErrors({ ...fieldErrors, houseNumber: undefined });
            }}
            placeholder="mis. A-01"
            autoComplete="off"
            aria-invalid={Boolean(fieldErrors.houseNumber)}
            aria-describedby={fieldErrors.houseNumber ? `${id}-house-error` : undefined}
            required
          />
          {fieldErrors.houseNumber && (
            <p id={`${id}-house-error`} className="mt-1 text-xs text-danger">
              {fieldErrors.houseNumber}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-status`} className="mb-1.5 block text-xs font-medium text-text-secondary">
            Status
          </label>
          <Select
            id={`${id}-status`}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as 'Active' | 'Vacant' })}
          >
            <option value="Active">Active</option>
            <option value="Vacant">Vacant</option>
          </Select>
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-family`} className="mb-1.5 block text-xs font-medium text-text-secondary">
          Head of Family <span aria-hidden="true" className="text-danger">*</span>
        </label>
        <Input
          id={`${id}-family`}
          value={form.headOfFamily}
          onChange={(e) => {
            setForm({ ...form, headOfFamily: e.target.value });
            if (fieldErrors.headOfFamily) setFieldErrors({ ...fieldErrors, headOfFamily: undefined });
          }}
          placeholder="Nama kepala keluarga"
          autoComplete="name"
          aria-invalid={Boolean(fieldErrors.headOfFamily)}
          aria-describedby={fieldErrors.headOfFamily ? `${id}-family-error` : undefined}
          required
        />
        {fieldErrors.headOfFamily && (
          <p id={`${id}-family-error`} className="mt-1 text-xs text-danger">
            {fieldErrors.headOfFamily}
          </p>
        )}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-phone`} className="mb-1.5 block text-xs font-medium text-text-secondary">
            Phone
          </label>
          <Input
            id={`${id}-phone`}
            type="tel"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="0812…"
            autoComplete="tel"
          />
        </div>
        <div>
          <label htmlFor={`${id}-address`} className="mb-1.5 block text-xs font-medium text-text-secondary">
            Address
          </label>
          <Input
            id={`${id}-address`}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            placeholder="Nama jalan dan nomor"
            autoComplete="street-address"
          />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-notes`} className="mb-1.5 block text-xs font-medium text-text-secondary">
          Notes
        </label>
        <Input
          id={`${id}-notes`}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          placeholder="Catatan tambahan"
        />
      </div>
      {(error || fieldErrors.houseNumber || fieldErrors.headOfFamily) && (
        <Alert tone="error" inline>{error || fieldErrors.houseNumber || fieldErrors.headOfFamily}</Alert>
      )}
      <div className="flex justify-end gap-2 border-t border-border pt-4">
        <Button type="button" variant="secondary" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </form>
  );
}

export function HouseholdTable({ households, stale }: Props) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Household | null>(null);
  const [deleting, setDeleting] = useState<Household | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const create = useCreateHousehold();
  const update = useUpdateHousehold();
  const remove = useDeleteHousehold();
  const tableRef = useRef<HTMLDivElement>(null);
  const seenRef = useRef<Set<string> | null>(null);

  useGSAP(
    () => {
      const root = tableRef.current;
      if (!root) return;
      const rows = gsap.utils.toArray<HTMLElement>('tbody tr[data-household-id]', root);
      const ids = rows.map((row) => row.dataset.householdId ?? '');
      if (prefersReducedMotion()) {
        seenRef.current = new Set(ids);
        return;
      }
      if (seenRef.current === null) {
        if (rows.length) {
          gsap.fromTo(
            rows,
            { opacity: 0, y: 6 },
            {
              opacity: 1,
              y: 0,
              duration: 0.24,
              ease: MOTION.ease.out,
              stagger: { amount: Math.min(0.24, Math.max(0, (rows.length - 1) * 0.03)) },
              clearProps: 'opacity,transform',
            }
          );
        }
      } else {
        const fresh = rows.filter((row) => !seenRef.current!.has(row.dataset.householdId ?? ''));
        if (fresh.length) {
          gsap.fromTo(
            fresh,
            { opacity: 0, y: -6 },
            { opacity: 1, y: 0, duration: 0.28, ease: MOTION.ease.out, clearProps: 'opacity,transform' }
          );
        }
      }
      seenRef.current = new Set(ids);
    },
    { dependencies: [households], scope: tableRef }
  );

  function handleCreate(input: HouseholdInput) {
    setFormError(null);
    create.mutate(input, {
      onSuccess: () => setCreateOpen(false),
      onError: (e: unknown) => setFormError(getErrorMessage(e)),
    });
  }

  function handleUpdate(input: HouseholdInput) {
    if (!editing) return;
    setFormError(null);
    update.mutate(
      { id: editing.id, input },
      {
        onSuccess: () => setEditing(null),
        onError: (e: unknown) => setFormError(getErrorMessage(e)),
      }
    );
  }

  function confirmDelete() {
    const target = deleting;
    if (!target) return;
    setDeleting(null);
    setDeleteError(null);
    const row = tableRef.current?.querySelector<HTMLElement>(`tr[data-household-id="${target.id}"]`) ?? null;
    const run = () =>
      remove.mutate(target.id, {
        onError: (e) => {
          setDeleteError(
            `Could not confirm deletion of household ${target.houseNumber}. ${getErrorMessage(e)} Refresh households before trying again.`
          );
          if (row?.isConnected) {
            gsap.to(row, {
              opacity: 1,
              x: 0,
              duration: MOTION.duration.base,
              ease: MOTION.ease.out,
              clearProps: 'opacity,transform',
            });
          }
        },
      });
    if (row && !prefersReducedMotion()) {
      gsap.to(row, { opacity: 0, x: 8, duration: 0.16, ease: MOTION.ease.in, onComplete: run });
    } else {
      run();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">
          {households.length} {households.length === 1 ? 'household' : 'households'} registered
        </p>
        <Button
          variant="primary"
          onClick={() => {
            setFormError(null);
            setCreateOpen(true);
          }}
          disabled={stale}
        >
          + Add Household
        </Button>
      </div>
      {deleteError && <Alert tone="error">{deleteError}</Alert>}

      <div ref={tableRef} className="overflow-hidden rounded-xl border border-border bg-canvas">
        <div
          className="overflow-x-auto focus-visible:outline-offset-[-2px]"
          role="region"
          aria-label="Households"
          tabIndex={0}
        >
          <table>
            <caption className="sr-only">Registered households</caption>
            <thead>
              <tr>
                <Th className="hidden lg:table-cell">House no.</Th>
                <Th>Head of family</Th>
                <Th className="hidden lg:table-cell">Phone</Th>
                <Th>Status</Th>
                <Th className="text-right">Actions</Th>
              </tr>
            </thead>
            <tbody>
              {households.length === 0 && (
                <tr>
                  <Td colSpan={5} className="p-0">
                    <EmptyState
                      icon={<IconHouseholds className="h-5 w-5" />}
                      title="No households yet."
                      hint="Add your first household to start billing."
                    />
                  </Td>
                </tr>
              )}
              {households.map((h) => (
                <tr key={h.id} data-household-id={h.id} className="transition-colors duration-100 hover:bg-surface/70">
                  <Td className="hidden whitespace-nowrap font-mono text-xs font-medium lg:table-cell lg:text-sm">
                    {h.houseNumber}
                  </Td>
                  <Td className="min-w-0 break-words sm:min-w-[120px]">
                    <span className="mb-0.5 block font-mono text-xs font-medium text-text-secondary lg:hidden">
                      {h.houseNumber}
                    </span>
                    {h.headOfFamily}
                  </Td>
                  <Td className="hidden whitespace-nowrap font-mono text-xs text-text-secondary lg:table-cell">
                    {h.phone ?? 'Not provided'}
                  </Td>
                  <Td>
                    {h.status === 'Active' ? (
                      <Badge variant="active" className="min-w-[76px] justify-center">Active</Badge>
                    ) : (
                      <Badge variant="vacant" className="min-w-[76px] justify-center">Vacant</Badge>
                    )}
                  </Td>
                  <Td className="text-right">
                    <div className="inline-flex items-center justify-end gap-1 sm:gap-1.5">
                      <Button
                        variant="secondary"
                        onClick={() => {
                          setFormError(null);
                          setEditing(h);
                        }}
                        disabled={stale}
                        aria-label="Edit"
                        className="min-w-11 justify-center !px-0 lg:min-w-0 lg:!px-2.5"
                      >
                        <IconPencil className="h-4 w-4" />
                        <span className="hidden lg:inline">Edit</span>
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleting(h);
                        }}
                        disabled={stale || remove.isPending}
                        aria-label="Delete"
                        className="min-w-11 justify-center !px-0 lg:min-w-0 lg:!px-2.5"
                      >
                        <IconTrash className="h-4 w-4" />
                        <span className="hidden lg:inline">Delete</span>
                      </Button>
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Household" panelClassName="max-w-lg">
        <HouseholdForm
          initial={emptyForm}
          onSubmit={handleCreate}
          onCancel={() => setCreateOpen(false)}
          submitting={create.isPending}
          error={formError}
        />
      </Modal>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Household"
        panelClassName="max-w-lg"
      >
        {editing && (
          <HouseholdForm
            initial={{
              houseNumber: editing.houseNumber,
              headOfFamily: editing.headOfFamily,
              phone: editing.phone ?? '',
              address: editing.address ?? '',
              status: editing.status,
              notes: editing.notes ?? '',
            }}
            onSubmit={handleUpdate}
            onCancel={() => setEditing(null)}
            submitting={update.isPending}
            error={formError}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete household ${deleting?.houseNumber ?? ''}?`}
        description={
          <>
            <strong className="font-medium text-text-primary">{deleting?.headOfFamily}</strong> will be removed from the
            household list. This cannot be undone. Households with existing bill records cannot be deleted.
          </>
        }
        confirmLabel="Delete household"
        pendingLabel="Deleting…"
        pending={remove.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}
