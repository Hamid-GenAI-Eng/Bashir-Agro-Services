import { mockStore } from '@/data/mockStore';
import { httpClient, USE_MOCK_ADAPTER } from './httpClient';
import { DashboardTransactionRow, NotificationItem } from '@/types/domain';

export type DateRangePreset = 'today' | 'week' | 'month' | 'custom';
export type ChartPeriod = 'daily' | 'weekly' | 'monthly';

export interface ChartDataPoint {
  label: string;
  sales: number;
  purchases: number;
}

export interface DashboardSnapshot {
  kpis: {
    todaySales: number;
    todayPurchases: number;
    cashInHand: number;
    customerReceivables: number;
    supplierPayables: number;
    estimatedNetProfit: number;
  };
  storeSummary: {
    todaySales: number;
    stockValue: number;
    lowStockCount: number;
    customerOutstanding: number;
  };
  aaratSummary: {
    todayAaratSales: number;
    todayFarmerPurchases: number;
    totalCommodityKg: number;
    farmerOutstanding: number;
  };
  chartSeries: Record<ChartPeriod, ChartDataPoint[]>;
  recentTransactions: DashboardTransactionRow[];
}

const BASE_SERIES: Record<ChartPeriod, ChartDataPoint[]> = {
  daily: [
    { label: '26 Nov', sales: 142000, purchases: 76000 },
    { label: '27 Nov', sales: 158000, purchases: 95000 },
    { label: '28 Nov', sales: 128000, purchases: 64000 },
    { label: '29 Nov', sales: 192000, purchases: 112000 },
    { label: '30 Nov', sales: 174000, purchases: 88000 },
    { label: '01 Dec', sales: 165000, purchases: 84000 },
    { label: '02 Dec', sales: 185500, purchases: 92000 },
  ],
  weekly: [
    { label: 'Wk 1', sales: 195000, purchases: 118000 },
    { label: 'Wk 2', sales: 215000, purchases: 132000 },
    { label: 'Wk 3', sales: 178000, purchases: 105000 },
    { label: 'Wk 4', sales: 228000, purchases: 141000 },
  ],
  monthly: [
    { label: 'Jul', sales: 154000, purchases: 98000 },
    { label: 'Aug', sales: 182000, purchases: 115000 },
    { label: 'Sep', sales: 204000, purchases: 129000 },
    { label: 'Oct', sales: 221000, purchases: 138000 },
    { label: 'Nov', sales: 212000, purchases: 124000 },
    { label: 'Dec', sales: 185500, purchases: 92000 },
  ],
};

export const dashboardService = {
  async getSnapshot(range: DateRangePreset = 'today'): Promise<DashboardSnapshot> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<DashboardSnapshot>(`/dashboard?range=${range}`);
    }

    const mult = range === 'week' ? 3.8 : range === 'month' ? 14.5 : range === 'custom' ? 6.2 : 1;
    const customerReceivables = mockStore.db.customers.reduce(
      (sum, c) => sum + c.storeBalance + c.aaratBalance,
      0,
    );
    const storeOutstanding = mockStore.db.customers.reduce((sum, c) => sum + c.storeBalance, 0);
    const supplierPayables = mockStore.db.suppliers.reduce((sum, s) => sum + s.currentBalance, 0);
    const farmerOutstanding = mockStore.db.farmers.reduce((sum, f) => sum + f.currentPayable, 0);
    const storeStockValue = mockStore.db.products.reduce(
      (sum, p) => sum + p.availableQty * p.purchasePrice,
      0,
    );
    const lowStockCount = mockStore.db.products.filter(
      (p) => p.availableQty <= p.minStock,
    ).length;
    const totalCommodityKg = Math.round(
      mockStore.db.commodities.reduce((sum, c) => sum + c.availMann * c.kgPerMann, 0),
    );

    return {
      kpis: {
        todaySales: Math.round(185500 * mult),
        todayPurchases: Math.round(92000 * mult),
        cashInHand: 245800,
        customerReceivables: customerReceivables || 680000,
        supplierPayables: supplierPayables || 325000,
        estimatedNetProfit: Math.round(42500 * mult),
      },
      storeSummary: {
        todaySales: Math.round(65500 * mult),
        stockValue: storeStockValue,
        lowStockCount,
        customerOutstanding: storeOutstanding,
      },
      aaratSummary: {
        todayAaratSales: Math.round(120000 * mult),
        todayFarmerPurchases: Math.round(85000 * mult),
        totalCommodityKg,
        farmerOutstanding,
      },
      chartSeries: BASE_SERIES,
      recentTransactions: mockStore.getDashboardTransactions(),
    };
  },

  async getNotifications(): Promise<NotificationItem[]> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<NotificationItem[]>('/notifications');
    }
    return [...mockStore.db.notifications];
  },

  async markAllNotificationsRead(): Promise<void> {
    if (!USE_MOCK_ADAPTER) {
      return httpClient.request<void>('/notifications/read-all', { method: 'POST' });
    }
    mockStore.markAllNotificationsRead();
  },
};
