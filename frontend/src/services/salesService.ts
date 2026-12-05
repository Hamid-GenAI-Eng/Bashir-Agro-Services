import { mockStore } from '@/data/mockStore';
import { PaymentMethod, SaleRecord } from '@/types/domain';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';

export const salesService = {
  async list(): Promise<SaleRecord[]> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<SaleRecord[]>('/sales');
    return mockStore.db.sales.map((s) => ({ ...s, items: [...s.items], payments: [...s.payments] }));
  },

  async getById(id: string): Promise<SaleRecord | undefined> {
    if (!USE_MOCK_ADAPTER) return httpClient.request<SaleRecord>(`/sales/${id}`);
    return mockStore.db.sales.find((s) => s.id === id);
  },

  async save(payload: Omit<SaleRecord, 'id' | 'payments'> & { id?: string }): Promise<SaleRecord> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<SaleRecord>(payload.id ? `/sales/${payload.id}` : '/sales', {
        method: payload.id ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
    }
    return mockStore.saveSale(payload);
  },

  async receivePayment(
    saleId: string,
    payload: { amount: number; date: string; method: PaymentMethod; reference: string; notes?: string },
  ): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/sales/${saleId}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      return;
    }
    mockStore.receiveSalePayment(
      saleId,
      payload.amount,
      payload.date,
      payload.method,
      payload.reference,
      payload.notes,
    );
  },

  async reverse(saleId: string): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      await httpClient.request(`/sales/${saleId}/reverse`, { method: 'POST' });
      return;
    }
    mockStore.reverseSale(saleId);
  },
};
