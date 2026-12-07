'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { createAccount, createBusinessPartner, createCategory } from '@/lib/api';
import type {
  AccountRequest,
  ApiAccount,
  ApiBusinessPartner,
  ApiCategory,
  ApiTransactionNature,
  BusinessPartnerRequest,
  CategoryRequest,
} from '@/types/api';
import { ManagementFormModal } from './management-page';

export type RegistrationEntity = 'account' | 'category' | 'business-partner';

export function RegistrationModal({
  entity,
  nature,
  onClose,
  onAccountCreated,
  onCategoryCreated,
  onBusinessPartnerCreated,
}: {
  entity: RegistrationEntity;
  nature: ApiTransactionNature;
  onClose: () => void;
  onAccountCreated: (account: ApiAccount) => void;
  onCategoryCreated: (category: ApiCategory) => void;
  onBusinessPartnerCreated: (businessPartner: ApiBusinessPartner) => void;
}) {
  const queryClient = useQueryClient();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  async function save(operation: () => Promise<void>) {
    setErrorMessage('');
    setIsSubmitting(true);
    try {
      await operation();
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Não foi possível criar o cadastro.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function saveAccount(payload: AccountRequest) {
    void save(async () => {
      onAccountCreated(await createAccount(payload));
      void queryClient.invalidateQueries({ queryKey: ['accounts'] });
      void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
    });
  }

  function saveCategory(payload: CategoryRequest) {
    void save(async () => {
      onCategoryCreated(await createCategory(payload));
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
      void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
    });
  }

  function saveBusinessPartner(payload: BusinessPartnerRequest) {
    void save(async () => {
      onBusinessPartnerCreated(await createBusinessPartner(payload));
      void queryClient.invalidateQueries({ queryKey: ['business-partners'] });
      void queryClient.invalidateQueries({ queryKey: ['transaction-options'] });
    });
  }

  return (
    <ManagementFormModal
      dialog={{ entity, mode: 'create' }}
      isSubmitting={isSubmitting}
      errorMessage={errorMessage}
      initialBusinessPartnerType={nature === 'INFLOW' ? 'CUSTOMER' : 'SUPPLIER'}
      lockBusinessPartnerType
      initialCategoryNature={nature}
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
      onSaveAccount={saveAccount}
      onSaveCategory={saveCategory}
      onSaveBusinessPartner={saveBusinessPartner}
    />
  );
}
