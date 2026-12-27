'use client';

import { ReactNode } from 'react';
import { Button, Spinner } from './index';
import { Modal } from './Modal';

interface Props {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  pending?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  pendingLabel = 'Memproses…',
  cancelLabel = 'Batal',
  tone = 'danger',
  pending = false,
  onConfirm,
  onClose,
}: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <>
          <Button type="button" variant="secondary" onClick={onClose} disabled={pending} data-autofocus>
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={tone === 'danger' ? 'danger-solid' : 'primary'}
            onClick={onConfirm}
            disabled={pending}
          >
            {pending && <Spinner />}
            {pending ? pendingLabel : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-text-secondary">{description}</div>
    </Modal>
  );
}
