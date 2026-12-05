import { mockStore } from '@/data/mockStore';
import { PaymentMethod, PurchaseRecord } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export const purchaseService = {
  async list(): Promise<PurchaseRecord[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<PurchaseRecord[]>('/purchases');
    return mockStore.db.purchases.map((p) => ({ ...p, items: [...p.items], payments: [...p.payments] }));
  },

  async getById(id: string): Promise<PurchaseRecord | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<PurchaseRecord>(`/purchases/${id}`);
    return mockStore.db.purchases.find((p) => p.id === id);
  },

  async save(
    payload: Omit<PurchaseRecord, 'id' | 'payments'> & { id?: string },
  ): Promise<PurchaseRecord> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<PurchaseRecord>(
        payload.id ? `/purchases/${payload.id}` : '/purchases',
        {
          method: payload.id ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
    }
    return mockStore.savePurchase(payload);
  },

  async makePayment(
    purchaseId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/purchases/${purchaseId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.makePurchasePayment(
      purchaseId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
      payload.notes,
    );
  },

  async reverse(purchaseId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/purchases/${purchaseId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reversePurchase(purchaseId);
  },
};
