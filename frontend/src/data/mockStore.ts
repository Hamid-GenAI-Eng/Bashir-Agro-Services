import {
  AaratPurchase,
  AaratSale,
  Commodity,
  CommodityMovement,
  Customer,
  DashboardTransactionRow,
  Farmer,
  KhataLedgerEntry,
  NotificationItem,
  PaymentMethod,
  Product,
  PurchaseRecord,
  SaleRecord,
  StockMovement,
  Supplier,
} from '@/types/domain';
import { roundPKR } from '@/lib/formatters';

function todayFormatted(): { display: string; iso: string } {
  return { display: '03 Dec 2026', iso: '2026-12-03' };
}

function makeInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'BA';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export interface StoreDatabase {
  products: Product[];
  stockMovements: StockMovement[];
  sales: SaleRecord[];
  purchases: PurchaseRecord[];
  customers: Customer[];
  suppliers: Supplier[];
  farmers: Farmer[];
  khataEntries: KhataLedgerEntry[];
  commodities: Commodity[];
  commodityMovements: CommodityMovement[];
  aaratPurchases: AaratPurchase[];
  aaratSales: AaratSale[];
  notifications: NotificationItem[];
}

function createInitialDb(): StoreDatabase {
  return {
    products: [
      {
        id: '1',
        code: 'AGR-SD-101',
        name: 'Super Basmati Seed',
        category: 'Seeds',
        brand: 'Guard Seeds',
        packing: '50 KG Bag',
        unit: 'Bags',
        availableQty: 48,
        minStock: 25,
        purchasePrice: 6200,
        salePrice: 7100,
        status: 'Active',
      },
      {
        id: '2',
        code: 'AGR-SD-104',
        name: 'Hybrid Corn Seed',
        category: 'Seeds',
        brand: 'Pioneer',
        packing: '5 KG Packet',
        unit: 'Packets',
        availableQty: 14,
        minStock: 20,
        purchasePrice: 4800,
        salePrice: 5500,
        status: 'Active',
      },
      {
        id: '3',
        code: 'AGR-FT-201',
        name: 'Urea Fertilizer',
        category: 'Fertilizers',
        brand: 'Engro',
        packing: '50 KG Bag',
        unit: 'Bags',
        availableQty: 120,
        minStock: 40,
        purchasePrice: 4350,
        salePrice: 4650,
        status: 'Active',
      },
      {
        id: '4',
        code: 'AGR-FT-205',
        name: 'DAP Fertilizer',
        category: 'Fertilizers',
        brand: 'FFC',
        packing: '50 KG Bag',
        unit: 'Bags',
        availableQty: 6,
        minStock: 30,
        purchasePrice: 11400,
        salePrice: 12100,
        status: 'Active',
      },
      {
        id: '5',
        code: 'AGR-PS-302',
        name: 'Insecticide 500 ML',
        category: 'Pesticides',
        brand: 'Bayer',
        packing: '500 ML Bottle',
        unit: 'Bottles',
        availableQty: 0,
        minStock: 20,
        purchasePrice: 1850,
        salePrice: 2200,
        status: 'Active',
      },
      {
        id: '6',
        code: 'AGR-SD-109',
        name: 'Wheat Seed 2026',
        category: 'Seeds',
        brand: 'Local Brand',
        packing: '40 KG Bag',
        unit: 'Bags',
        availableQty: 4,
        minStock: 20,
        purchasePrice: 4900,
        salePrice: 5600,
        status: 'Active',
      },
    ],
    stockMovements: [
      {
        id: 'SM-1',
        productCode: 'AGR-SD-101',
        date: '02 Dec 2026',
        reference: 'PUR-0025',
        type: 'Purchase',
        partyOrDescription: 'ABC Seeds',
        qtyIn: 50,
        qtyOut: 0,
        balanceAfter: 56,
      },
      {
        id: 'SM-2',
        productCode: 'AGR-SD-101',
        date: '02 Dec 2026',
        reference: 'INV-0085',
        type: 'Sale',
        partyOrDescription: 'Muhammad Aslam',
        qtyIn: 0,
        qtyOut: 5,
        balanceAfter: 51,
      },
      {
        id: 'SM-3',
        productCode: 'AGR-SD-101',
        date: '29 Nov 2026',
        reference: 'INV-0082',
        type: 'Sale',
        partyOrDescription: 'Usman Khan',
        qtyIn: 0,
        qtyOut: 3,
        balanceAfter: 48,
      },
      {
        id: 'SM-4',
        productCode: 'AGR-FT-205',
        date: '01 Dec 2026',
        reference: 'INV-0084',
        type: 'Sale',
        partyOrDescription: 'Ali Traders',
        qtyIn: 0,
        qtyOut: 10,
        balanceAfter: 6,
      },
    ],
    sales: [
      {
        id: 'INV-0085',
        date: '03 Dec 2026',
        isoDate: '2026-12-03',
        customerCode: 'CUS-001',
        customerName: 'Muhammad Aslam',
        customerPhone: '0300-1234567',
        itemsCount: 4,
        items: [
          {
            id: 'SI-1',
            productCode: 'AGR-SD-101',
            productName: 'Super Basmati Seed',
            category: 'Seeds',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 5,
            rate: 7100,
            discount: 0,
            lineTotal: 35500,
          },
          {
            id: 'SI-2',
            productCode: 'AGR-FT-201',
            productName: 'Urea Fertilizer',
            category: 'Fertilizers',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 10,
            rate: 4650,
            discount: 0,
            lineTotal: 46500,
          },
          {
            id: 'SI-3',
            productCode: 'AGR-PS-302',
            productName: 'Insecticide 500 ML',
            category: 'Pesticides',
            packing: '500 ML Bottle',
            unit: 'Bottles',
            qty: 2,
            rate: 1500,
            discount: 0,
            lineTotal: 3000,
          },
        ],
        subtotal: 85000,
        discount: 0,
        totalAmount: 85000,
        receivedAmount: 50000,
        status: 'Posted',
        notes: 'Delivered at Main Mandi Gate.',
        payments: [
          {
            id: 'SP-1',
            date: '03 Dec 2026',
            reference: 'RCV-0105',
            method: 'Cash',
            amount: 50000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'INV-0084',
        date: '02 Dec 2026',
        isoDate: '2026-12-02',
        customerCode: 'CUS-002',
        customerName: 'Ali Traders',
        customerPhone: '0301-7654321',
        itemsCount: 3,
        items: [
          {
            id: 'SI-4',
            productCode: 'AGR-FT-205',
            productName: 'DAP Fertilizer',
            category: 'Fertilizers',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 10,
            rate: 12000,
            discount: 0,
            lineTotal: 120000,
          },
        ],
        subtotal: 120000,
        discount: 0,
        totalAmount: 120000,
        receivedAmount: 120000,
        status: 'Posted',
        payments: [
          {
            id: 'SP-2',
            date: '02 Dec 2026',
            reference: 'RCV-0102',
            method: 'Bank Transfer',
            amount: 120000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'INV-0083',
        date: '02 Dec 2026',
        isoDate: '2026-12-02',
        customerCode: 'CUS-003',
        customerName: 'Ahmed Agriculture',
        customerPhone: '0302-4567890',
        itemsCount: 5,
        items: [
          {
            id: 'SI-5',
            productCode: 'AGR-FT-201',
            productName: 'Urea Fertilizer',
            category: 'Fertilizers',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 14,
            rate: 4650,
            discount: 100,
            lineTotal: 65000,
          },
        ],
        subtotal: 65100,
        discount: 100,
        totalAmount: 65000,
        receivedAmount: 0,
        status: 'Posted',
        payments: [],
      },
      {
        id: 'INV-0082',
        date: '01 Dec 2026',
        isoDate: '2026-12-01',
        customerCode: 'CUS-004',
        customerName: 'Usman Khan',
        customerPhone: '0303-9876543',
        itemsCount: 2,
        items: [
          {
            id: 'SI-6',
            productCode: 'AGR-SD-101',
            productName: 'Super Basmati Seed',
            category: 'Seeds',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 6,
            rate: 7000,
            discount: 0,
            lineTotal: 42000,
          },
        ],
        subtotal: 42000,
        discount: 0,
        totalAmount: 42000,
        receivedAmount: 42000,
        status: 'Posted',
        payments: [
          {
            id: 'SP-3',
            date: '01 Dec 2026',
            reference: 'RCV-0098',
            method: 'Cash',
            amount: 42000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'INV-0081',
        date: '30 Nov 2026',
        isoDate: '2026-11-30',
        customerCode: 'CUS-005',
        customerName: 'Bilal Store',
        customerPhone: '0304-1122334',
        itemsCount: 3,
        items: [
          {
            id: 'SI-7',
            productCode: 'AGR-FT-201',
            productName: 'Urea Fertilizer',
            category: 'Fertilizers',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 20,
            rate: 4750,
            discount: 0,
            lineTotal: 95000,
          },
        ],
        subtotal: 95000,
        discount: 0,
        totalAmount: 95000,
        receivedAmount: 60000,
        status: 'Posted',
        payments: [
          {
            id: 'SP-4',
            date: '30 Nov 2026',
            reference: 'RCV-0094',
            method: 'Cash',
            amount: 60000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'INV-0080',
        date: '29 Nov 2026',
        isoDate: '2026-11-29',
        customerCode: 'CUS-006',
        customerName: 'Green Farm Supplies',
        customerPhone: '0305-5566778',
        itemsCount: 2,
        items: [
          {
            id: 'SI-8',
            productCode: 'AGR-SD-104',
            productName: 'Hybrid Corn Seed',
            category: 'Seeds',
            packing: '5 KG Packet',
            unit: 'Packets',
            qty: 5,
            rate: 5600,
            discount: 0,
            lineTotal: 28000,
          },
        ],
        subtotal: 28000,
        discount: 0,
        totalAmount: 28000,
        receivedAmount: 0,
        status: 'Draft',
        payments: [],
      },
    ],
    purchases: [
      {
        id: 'PUR-0025',
        date: '02 Dec 2026',
        isoDate: '2026-12-02',
        supplierCode: 'SUP-001',
        supplierName: 'ABC Seeds',
        supplierPhone: '+92 300 4128901',
        itemsCount: 4,
        items: [
          {
            id: 'PI-1',
            productCode: 'AGR-SD-101',
            productName: 'Super Basmati Seed',
            category: 'Seeds',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 50,
            rate: 4800,
            lineTotal: 240000,
          },
          {
            id: 'PI-2',
            productCode: 'AGR-PS-302',
            productName: 'Insecticide 500 ML',
            category: 'Pesticides',
            packing: '500 ML Bottle',
            unit: 'Bottles',
            qty: 10,
            rate: 1000,
            lineTotal: 10000,
          },
        ],
        subtotal: 250000,
        otherCharges: 0,
        totalAmount: 250000,
        paidAmount: 150000,
        status: 'Posted',
        notes: 'Received in Main Godown #1.',
        payments: [
          {
            id: 'PP-1',
            date: '02 Dec 2026',
            reference: 'PAY-0041',
            method: 'Bank Transfer',
            amount: 150000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'PUR-0024',
        date: '01 Dec 2026',
        isoDate: '2026-12-01',
        supplierCode: 'SUP-002',
        supplierName: 'Engro Fertilizers',
        supplierPhone: '+92 321 8845120',
        itemsCount: 3,
        items: [
          {
            id: 'PI-3',
            productCode: 'AGR-FT-201',
            productName: 'Urea Fertilizer',
            category: 'Fertilizers',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 40,
            rate: 4500,
            lineTotal: 180000,
          },
        ],
        subtotal: 180000,
        otherCharges: 0,
        totalAmount: 180000,
        paidAmount: 180000,
        status: 'Posted',
        payments: [
          {
            id: 'PP-2',
            date: '01 Dec 2026',
            reference: 'PAY-0039',
            method: 'Bank Transfer',
            amount: 180000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'PUR-0023',
        date: '30 Nov 2026',
        isoDate: '2026-11-30',
        supplierCode: 'SUP-003',
        supplierName: 'Guard Seeds',
        supplierPhone: '+92 301 7762340',
        itemsCount: 5,
        items: [
          {
            id: 'PI-4',
            productCode: 'AGR-SD-101',
            productName: 'Super Basmati Seed',
            category: 'Seeds',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 50,
            rate: 6400,
            lineTotal: 320000,
          },
        ],
        subtotal: 320000,
        otherCharges: 0,
        totalAmount: 320000,
        paidAmount: 0,
        status: 'Posted',
        payments: [],
      },
      {
        id: 'PUR-0022',
        date: '28 Nov 2026',
        isoDate: '2026-11-28',
        supplierCode: 'SUP-004',
        supplierName: 'FFC',
        supplierPhone: '+92 333 9120455',
        itemsCount: 2,
        items: [
          {
            id: 'PI-5',
            productCode: 'AGR-FT-205',
            productName: 'DAP Fertilizer',
            category: 'Fertilizers',
            packing: '50 KG Bag',
            unit: 'Bags',
            qty: 12,
            rate: 12083,
            lineTotal: 145000,
          },
        ],
        subtotal: 145000,
        otherCharges: 0,
        totalAmount: 145000,
        paidAmount: 145000,
        status: 'Posted',
        payments: [
          {
            id: 'PP-3',
            date: '28 Nov 2026',
            reference: 'PAY-0035',
            method: 'Cash',
            amount: 145000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'PUR-0021',
        date: '25 Nov 2026',
        isoDate: '2026-11-25',
        supplierCode: 'SUP-005',
        supplierName: 'Local Agricultural Supplier',
        supplierPhone: '+92 345 6091123',
        itemsCount: 3,
        items: [
          {
            id: 'PI-6',
            productCode: 'AGR-SD-109',
            productName: 'Wheat Seed 2026',
            category: 'Seeds',
            packing: '40 KG Bag',
            unit: 'Bags',
            qty: 19,
            rate: 5000,
            lineTotal: 95000,
          },
        ],
        subtotal: 95000,
        otherCharges: 0,
        totalAmount: 95000,
        paidAmount: 50000,
        status: 'Posted',
        payments: [
          {
            id: 'PP-4',
            date: '25 Nov 2026',
            reference: 'PAY-0031',
            method: 'Cash',
            amount: 50000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'PUR-0020',
        date: '24 Nov 2026',
        isoDate: '2026-11-24',
        supplierCode: 'SUP-006',
        supplierName: 'Green Agriculture Traders',
        supplierPhone: '+92 302 5518890',
        itemsCount: 2,
        items: [
          {
            id: 'PI-7',
            productCode: 'AGR-SD-104',
            productName: 'Hybrid Corn Seed',
            category: 'Seeds',
            packing: '5 KG Packet',
            unit: 'Packets',
            qty: 15,
            rate: 5000,
            lineTotal: 75000,
          },
        ],
        subtotal: 75000,
        otherCharges: 0,
        totalAmount: 75000,
        paidAmount: 0,
        status: 'Draft',
        payments: [],
      },
    ],
    customers: [
      {
        code: 'CUS-001',
        initials: 'MA',
        name: 'Muhammad Aslam',
        phone: '0300-1234567',
        address: 'Chak 12/GD, Okara',
        openingStoreBalance: 0,
        storeBalance: 35000,
        aaratBalance: 0,
        lastTx: '03 Dec 2026',
        isoDate: '2026-12-03',
        status: 'Active',
      },
      {
        code: 'CUS-002',
        initials: 'AT',
        name: 'Ali Traders',
        phone: '0301-7654321',
        address: 'Grain Market, Okara',
        openingStoreBalance: 0,
        storeBalance: 0,
        aaratBalance: 85000,
        lastTx: '02 Dec 2026',
        isoDate: '2026-12-02',
        status: 'Active',
      },
      {
        code: 'CUS-003',
        initials: 'AA',
        name: 'Ahmed Agriculture',
        phone: '0302-4567890',
        address: 'Main GT Road, Okara',
        openingStoreBalance: 0,
        storeBalance: 65000,
        aaratBalance: 20000,
        lastTx: '30 Nov 2026',
        isoDate: '2026-11-30',
        status: 'Active',
      },
      {
        code: 'CUS-004',
        initials: 'UK',
        name: 'Usman Khan',
        phone: '0303-9876543',
        address: 'Depalpur Road',
        openingStoreBalance: 0,
        storeBalance: 0,
        aaratBalance: 0,
        lastTx: '28 Nov 2026',
        isoDate: '2026-11-28',
        status: 'Active',
      },
      {
        code: 'CUS-005',
        initials: 'BS',
        name: 'Bilal Store',
        phone: '0304-1122334',
        address: 'Renala Khurd',
        openingStoreBalance: 0,
        storeBalance: 35000,
        aaratBalance: 0,
        lastTx: '25 Nov 2026',
        isoDate: '2026-11-25',
        status: 'Active',
      },
      {
        code: 'CUS-006',
        initials: 'GF',
        name: 'Green Farm Supplies',
        phone: '0305-5566778',
        address: 'Haveli Lakha',
        openingStoreBalance: 0,
        storeBalance: 15000,
        aaratBalance: 45000,
        lastTx: '24 Nov 2026',
        isoDate: '2026-11-24',
        status: 'Active',
      },
    ],
    suppliers: [
      {
        code: 'SUP-001',
        initials: 'AS',
        name: 'ABC Seeds',
        phone: '0300-1234567',
        address: 'Lahore Agri Hub',
        openingBalance: 20000,
        currentBalance: 100000,
        lastTx: '03 Dec 2026',
        isoDate: '2026-12-03',
        status: 'Active',
      },
      {
        code: 'SUP-002',
        initials: 'EF',
        name: 'Engro Fertilizers',
        phone: '0301-7654321',
        address: 'Multan Regional Office',
        openingBalance: 0,
        currentBalance: 0,
        lastTx: '02 Dec 2026',
        isoDate: '2026-12-02',
        status: 'Active',
      },
      {
        code: 'SUP-003',
        initials: 'GS',
        name: 'Guard Seeds',
        phone: '0302-4567890',
        address: 'Sahiwal Road',
        openingBalance: 15000,
        currentBalance: 320000,
        lastTx: '30 Nov 2026',
        isoDate: '2026-11-30',
        status: 'Active',
      },
      {
        code: 'SUP-004',
        initials: 'FF',
        name: 'FFC',
        phone: '0303-9876543',
        address: 'Okara Depot',
        openingBalance: 0,
        currentBalance: 0,
        lastTx: '28 Nov 2026',
        isoDate: '2026-11-28',
        status: 'Active',
      },
      {
        code: 'SUP-005',
        initials: 'LA',
        name: 'Local Agricultural Supplier',
        phone: '0304-1122334',
        address: 'Mandi Road, Okara',
        openingBalance: 10000,
        currentBalance: 45000,
        lastTx: '25 Nov 2026',
        isoDate: '2026-11-25',
        status: 'Active',
      },
      {
        code: 'SUP-006',
        initials: 'GA',
        name: 'Green Agriculture Traders',
        phone: '0305-5566778',
        address: 'Depalpur Chowk',
        openingBalance: 5000,
        currentBalance: 75000,
        lastTx: '24 Nov 2026',
        isoDate: '2026-11-24',
        status: 'Active',
      },
    ],
    farmers: [
      {
        code: 'FRM-001',
        initials: 'HB',
        name: 'Haji Boota',
        phone: '0300-4455661',
        village: 'Chak 18/GD, Okara',
        openingBalance: 25000,
        currentPayable: 159250,
        lastPurchase: '03 Dec 2026',
        isoDate: '2026-12-03',
        status: 'Active',
      },
      {
        code: 'FRM-002',
        initials: 'CA',
        name: 'Chaudhary Akram',
        phone: '0301-7788990',
        village: 'Depalpur Road',
        openingBalance: 0,
        currentPayable: 0,
        lastPurchase: '02 Dec 2026',
        isoDate: '2026-12-02',
        status: 'Active',
      },
      {
        code: 'FRM-003',
        initials: 'MR',
        name: 'Malik Riaz',
        phone: '0302-9900112',
        village: 'Renala Khurd',
        openingBalance: 10000,
        currentPayable: 436500,
        lastPurchase: '01 Dec 2026',
        isoDate: '2026-12-01',
        status: 'Active',
      },
      {
        code: 'FRM-004',
        initials: 'ST',
        name: 'Sardar Tariq',
        phone: '0303-5544332',
        village: 'Gogera Khas',
        openingBalance: 0,
        currentPayable: 397000,
        lastPurchase: '30 Nov 2026',
        isoDate: '2026-11-30',
        status: 'Active',
      },
      {
        code: 'FRM-005',
        initials: 'MK',
        name: 'Mian Khalid',
        phone: '0304-6677881',
        village: 'Haveli Lakha',
        openingBalance: 0,
        currentPayable: 0,
        lastPurchase: '29 Nov 2026',
        isoDate: '2026-11-29',
        status: 'Active',
      },
    ],
    khataEntries: [
      // Customer CUS-003 (Ahmed Agriculture)
      {
        id: 'KE-1',
        partyCode: 'CUS-003',
        partyType: 'customer',
        date: '02 Dec 2026',
        reference: 'INV-0083',
        division: 'Agriculture Store',
        description: 'Urea Fertilizer (14 Bags)',
        debit: 65000,
        credit: 0,
        runningBalance: 65000,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-2',
        partyCode: 'CUS-003',
        partyType: 'customer',
        date: '30 Nov 2026',
        reference: 'AAR-0016',
        division: 'Aarat Trading',
        description: 'Wheat Grain Sale (25 Mann)',
        debit: 102500,
        credit: 0,
        runningBalance: 167500,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-3',
        partyCode: 'CUS-003',
        partyType: 'customer',
        date: '30 Nov 2026',
        reference: 'RCV-0095',
        division: 'Aarat Trading',
        description: 'Partial Cash Receipt on AAR-0016',
        debit: 0,
        credit: 82500,
        runningBalance: 85000,
        method: 'Cash',
        recordedBy: 'Hamid Mahmood',
      },
      // Customer CUS-001 (Muhammad Aslam)
      {
        id: 'KE-4',
        partyCode: 'CUS-001',
        partyType: 'customer',
        date: '03 Dec 2026',
        reference: 'INV-0085',
        division: 'Agriculture Store',
        description: 'Seeds & Urea Sale Invoice',
        debit: 85000,
        credit: 0,
        runningBalance: 85000,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-5',
        partyCode: 'CUS-001',
        partyType: 'customer',
        date: '03 Dec 2026',
        reference: 'RCV-0105',
        division: 'Agriculture Store',
        description: 'Cash Payment Against INV-0085',
        debit: 0,
        credit: 50000,
        runningBalance: 35000,
        method: 'Cash',
        recordedBy: 'Hamid Mahmood',
      },
      // Customer CUS-002 (Ali Traders)
      {
        id: 'KE-6',
        partyCode: 'CUS-002',
        partyType: 'customer',
        date: '03 Dec 2026',
        reference: 'AAR-0018',
        division: 'Aarat Trading',
        description: 'Super Basmati Paddy (40 Mann)',
        debit: 180000,
        credit: 0,
        runningBalance: 180000,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-7',
        partyCode: 'CUS-002',
        partyType: 'customer',
        date: '03 Dec 2026',
        reference: 'RCV-0104',
        division: 'Aarat Trading',
        description: 'Advance Bank Transfer on AAR-0018',
        debit: 0,
        credit: 95000,
        runningBalance: 85000,
        method: 'Bank Transfer',
        recordedBy: 'Hamid Mahmood',
      },
      // Supplier SUP-001 (ABC Seeds)
      {
        id: 'KE-8',
        partyCode: 'SUP-001',
        partyType: 'supplier',
        date: '20 Nov 2026',
        reference: 'OPEN-SUP-001',
        description: 'Opening Balance Carried Forward',
        debit: 0,
        credit: 20000,
        runningBalance: 20000,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-9',
        partyCode: 'SUP-001',
        partyType: 'supplier',
        date: '02 Dec 2026',
        reference: 'PUR-0025',
        description: 'Seeds & Pesticide Purchase',
        debit: 0,
        credit: 250000,
        runningBalance: 270000,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-10',
        partyCode: 'SUP-001',
        partyType: 'supplier',
        date: '02 Dec 2026',
        reference: 'PAY-0041',
        description: 'Bank Transfer Payment + Settlement',
        debit: 170000,
        credit: 0,
        runningBalance: 100000,
        method: 'Bank Transfer',
        recordedBy: 'Hamid Mahmood',
      },
      // Farmer FRM-001 (Haji Boota)
      {
        id: 'KE-11',
        partyCode: 'FRM-001',
        partyType: 'farmer',
        date: '25 Nov 2026',
        reference: 'OPEN-FRM-001',
        description: 'Opening Balance Payable',
        deductions: 0,
        debit: 0,
        credit: 25000,
        runningBalance: 25000,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-12',
        partyCode: 'FRM-001',
        partyType: 'farmer',
        date: '28 Nov 2026',
        reference: 'ARP-0037',
        description: 'Wheat Grain 100 Mann @ PKR 3,850',
        deductions: 7700,
        debit: 0,
        credit: 377300,
        runningBalance: 402300,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-13',
        partyCode: 'FRM-001',
        partyType: 'farmer',
        date: '28 Nov 2026',
        reference: 'PAY-ARP-012',
        description: 'Cash Paid on ARP-0037',
        deductions: 0,
        debit: 402300,
        credit: 0,
        runningBalance: 0,
        method: 'Cash',
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-14',
        partyCode: 'FRM-001',
        partyType: 'farmer',
        date: '03 Dec 2026',
        reference: 'ARP-0042',
        description: 'Super Basmati Paddy 125 Mann @ PKR 4,200',
        deductions: 15750,
        debit: 0,
        credit: 509250,
        runningBalance: 509250,
        recordedBy: 'Hamid Mahmood',
      },
      {
        id: 'KE-15',
        partyCode: 'FRM-001',
        partyType: 'farmer',
        date: '03 Dec 2026',
        reference: 'PAY-ARP-021',
        description: 'Cash & Bank Payments on ARP-0042',
        deductions: 0,
        debit: 350000,
        credit: 0,
        runningBalance: 159250,
        method: 'Bank Transfer',
        recordedBy: 'Hamid Mahmood',
      },
    ],
    commodities: [
      {
        code: 'CMD-101',
        name: 'Super Basmati Paddy',
        variety: '1121 / Super Grade A',
        category: 'Rice / Paddy',
        kgPerMann: 40,
        availMann: 450,
        minAlertMann: 100,
        avgRatePerMann: 4150,
        refSaleRatePerMann: 4500,
        status: 'Active',
      },
      {
        code: 'CMD-102',
        name: 'Wheat Grain',
        variety: 'Fakhr-e-Bhakkar Milling',
        category: 'Grains',
        kgPerMann: 40,
        availMann: 380,
        minAlertMann: 120,
        avgRatePerMann: 3880,
        refSaleRatePerMann: 4100,
        status: 'Active',
      },
      {
        code: 'CMD-103',
        name: 'Yellow Maize',
        variety: 'Hybrid Feed Grade',
        category: 'Grains',
        kgPerMann: 40,
        availMann: 210.5,
        minAlertMann: 80,
        avgRatePerMann: 2790,
        refSaleRatePerMann: 3000,
        status: 'Active',
      },
      {
        code: 'CMD-104',
        name: 'Cotton Phutti',
        variety: 'Grade 1 Raw Cotton',
        category: 'Fiber',
        kgPerMann: 40,
        availMann: 90,
        minAlertMann: 50,
        avgRatePerMann: 7600,
        refSaleRatePerMann: 7950,
        status: 'Active',
      },
      {
        code: 'CMD-105',
        name: 'Canola / Mustard Seed',
        variety: 'High Oil Grade',
        category: 'Oilseeds',
        kgPerMann: 40,
        availMann: 42,
        minAlertMann: 60,
        avgRatePerMann: 6500,
        refSaleRatePerMann: 7000,
        status: 'Active',
      },
      {
        code: 'CMD-106',
        name: 'IRRI-6 Coarse Paddy',
        variety: 'Standard Mandi Lot',
        category: 'Rice / Paddy',
        kgPerMann: 40,
        availMann: 0,
        minAlertMann: 80,
        avgRatePerMann: 3100,
        refSaleRatePerMann: 3350,
        status: 'Active',
      },
    ],
    commodityMovements: [
      {
        id: 'CM-1',
        commodityCode: 'CMD-101',
        date: '03 Dec 2026',
        reference: 'ARP-0042',
        type: 'Aarat Purchase',
        partyOrDescription: 'Haji Boota',
        qtyChangeMann: 125,
        balanceAfterMann: 450,
      },
      {
        id: 'CM-2',
        commodityCode: 'CMD-101',
        date: '01 Dec 2026',
        reference: 'AAR-0018',
        type: 'Aarat Sale',
        partyOrDescription: 'Ali Traders',
        qtyChangeMann: -40,
        balanceAfterMann: 325,
      },
      {
        id: 'CM-3',
        commodityCode: 'CMD-101',
        date: '29 Nov 2026',
        reference: 'ADJ-009',
        type: 'Adjustment',
        partyOrDescription: 'Moisture Dryage',
        qtyChangeMann: -5,
        balanceAfterMann: 365,
      },
      {
        id: 'CM-4',
        commodityCode: 'CMD-102',
        date: '02 Dec 2026',
        reference: 'ARP-0041',
        type: 'Aarat Purchase',
        partyOrDescription: 'Chaudhary Akram',
        qtyChangeMann: 210,
        balanceAfterMann: 380,
      },
      {
        id: 'CM-5',
        commodityCode: 'CMD-103',
        date: '01 Dec 2026',
        reference: 'ARP-0040',
        type: 'Aarat Purchase',
        partyOrDescription: 'Malik Riaz',
        qtyChangeMann: 160,
        balanceAfterMann: 210.5,
      },
      {
        id: 'CM-6',
        commodityCode: 'CMD-104',
        date: '30 Nov 2026',
        reference: 'ARP-0039',
        type: 'Aarat Purchase',
        partyOrDescription: 'Sardar Tariq',
        qtyChangeMann: 90,
        balanceAfterMann: 90,
      },
    ],
    aaratPurchases: [
      {
        id: 'ARP-0042',
        date: '03 Dec 2026',
        isoDate: '2026-12-03',
        farmerCode: 'FRM-001',
        farmerName: 'Haji Boota',
        village: 'Chak 18/GD, Okara',
        phone: '0300-4455661',
        commodityCode: 'CMD-101',
        commodityName: 'Super Basmati Paddy',
        grossWeightKg: 5140,
        bardanaKg: 140,
        netWeightKg: 5000,
        ratePer40Kg: 4200,
        grossAmount: 525000,
        deductions: [
          { id: 'AD-1', type: 'Commission (Arhat)', description: '2.0% standard arhat', amount: 10500 },
          { id: 'AD-2', type: 'Loading / Palledari', description: '125 Mann @ PKR 26', amount: 3250 },
          { id: 'AD-3', type: 'Moisture / Quality', description: '1.2% moisture cut', amount: 2000 },
        ],
        paidAmount: 350000,
        status: 'Posted',
        payments: [
          {
            id: 'AP-1',
            date: '03 Dec 2026',
            reference: 'PAY-ARP-018',
            method: 'Cash',
            amount: 200000,
            recordedBy: 'Hamid Mahmood',
          },
          {
            id: 'AP-2',
            date: '03 Dec 2026',
            reference: 'PAY-ARP-021',
            method: 'Bank Transfer',
            amount: 150000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'ARP-0041',
        date: '02 Dec 2026',
        isoDate: '2026-12-02',
        farmerCode: 'FRM-002',
        farmerName: 'Chaudhary Akram',
        village: 'Depalpur Road',
        phone: '0301-7788990',
        commodityCode: 'CMD-102',
        commodityName: 'Wheat Grain',
        grossWeightKg: 8600,
        bardanaKg: 200,
        netWeightKg: 8400,
        ratePer40Kg: 3900,
        grossAmount: 819000,
        deductions: [
          { id: 'AD-4', type: 'Commission (Arhat)', description: 'Standard arhat fee', amount: 12000 },
          { id: 'AD-5', type: 'Transport / Freight', description: 'Trolley hire adjustment', amount: 6000 },
        ],
        paidAmount: 801000,
        status: 'Posted',
        payments: [
          {
            id: 'AP-3',
            date: '02 Dec 2026',
            reference: 'PAY-ARP-016',
            method: 'Bank Transfer',
            amount: 801000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'ARP-0040',
        date: '01 Dec 2026',
        isoDate: '2026-12-01',
        farmerCode: 'FRM-003',
        farmerName: 'Malik Riaz',
        village: 'Renala Khurd',
        phone: '0302-9900112',
        commodityCode: 'CMD-103',
        commodityName: 'Yellow Maize',
        grossWeightKg: 6560,
        bardanaKg: 160,
        netWeightKg: 6400,
        ratePer40Kg: 2800,
        grossAmount: 448000,
        deductions: [
          { id: 'AD-6', type: 'Commission (Arhat)', description: '2.0% arhat fee', amount: 8960 },
          { id: 'AD-7', type: 'Loading / Palledari', description: 'Unloading labor', amount: 2540 },
        ],
        paidAmount: 0,
        status: 'Posted',
        payments: [],
      },
      {
        id: 'ARP-0039',
        date: '30 Nov 2026',
        isoDate: '2026-11-30',
        farmerCode: 'FRM-004',
        farmerName: 'Sardar Tariq',
        village: 'Gogera Khas',
        phone: '0303-5544332',
        commodityCode: 'CMD-104',
        commodityName: 'Cotton Phutti',
        grossWeightKg: 3680,
        bardanaKg: 80,
        netWeightKg: 3600,
        ratePer40Kg: 7600,
        grossAmount: 684000,
        deductions: [
          { id: 'AD-8', type: 'Commission (Arhat)', description: 'Standard 2% arhat', amount: 13680 },
          { id: 'AD-9', type: 'Loading / Palledari', description: 'Palledari charges', amount: 4320 },
        ],
        paidAmount: 269000,
        status: 'Posted',
        payments: [
          {
            id: 'AP-4',
            date: '30 Nov 2026',
            reference: 'PAY-ARP-014',
            method: 'Cash',
            amount: 269000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'ARP-0038',
        date: '29 Nov 2026',
        isoDate: '2026-11-29',
        farmerCode: 'FRM-005',
        farmerName: 'Mian Khalid',
        village: 'Haveli Lakha',
        phone: '0304-6677881',
        commodityCode: 'CMD-102',
        commodityName: 'Wheat Grain',
        grossWeightKg: 3280,
        bardanaKg: 80,
        netWeightKg: 3200,
        ratePer40Kg: 4100,
        grossAmount: 328000,
        deductions: [],
        paidAmount: 0,
        status: 'Draft',
        payments: [],
      },
      {
        id: 'ARP-0037',
        date: '28 Nov 2026',
        isoDate: '2026-11-28',
        farmerCode: 'FRM-001',
        farmerName: 'Haji Boota',
        village: 'Chak 18/GD, Okara',
        phone: '0300-4455661',
        commodityCode: 'CMD-102',
        commodityName: 'Wheat Grain',
        grossWeightKg: 4100,
        bardanaKg: 100,
        netWeightKg: 4000,
        ratePer40Kg: 3850,
        grossAmount: 385000,
        deductions: [
          { id: 'AD-10', type: 'Commission (Arhat)', description: '2.0% standard arhat', amount: 7700 },
        ],
        paidAmount: 377300,
        status: 'Posted',
        payments: [
          {
            id: 'AP-5',
            date: '28 Nov 2026',
            reference: 'PAY-ARP-012',
            method: 'Cash',
            amount: 377300,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
    ],
    aaratSales: [
      {
        id: 'AAR-0018',
        date: '03 Dec 2026',
        isoDate: '2026-12-03',
        customerCode: 'CUS-002',
        customerName: 'Ali Traders',
        customerPhone: '0301-7654321',
        commodityCode: 'CMD-101',
        commodityName: 'Super Basmati Paddy',
        qty: 40,
        unit: 'Mann',
        qtyInMann: 40,
        ratePerUnit: 4500,
        discount: 0,
        totalAmount: 180000,
        receivedAmount: 95000,
        status: 'Posted',
        payments: [
          {
            id: 'AS-1',
            date: '03 Dec 2026',
            reference: 'RCV-AAR-011',
            method: 'Bank Transfer',
            amount: 95000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'AAR-0017',
        date: '02 Dec 2026',
        isoDate: '2026-12-02',
        customerCode: 'CUS-002',
        customerName: 'Ali Traders',
        customerPhone: '0301-7654321',
        commodityCode: 'CMD-101',
        commodityName: 'Super Basmati Paddy',
        qty: 80,
        unit: 'Mann',
        qtyInMann: 80,
        ratePerUnit: 4550,
        discount: 0,
        totalAmount: 364000,
        receivedAmount: 364000,
        status: 'Posted',
        payments: [
          {
            id: 'AS-2',
            date: '02 Dec 2026',
            reference: 'RCV-AAR-009',
            method: 'Bank Transfer',
            amount: 364000,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'AAR-0016',
        date: '30 Nov 2026',
        isoDate: '2026-11-30',
        customerCode: 'CUS-003',
        customerName: 'Ahmed Agriculture',
        customerPhone: '0302-4567890',
        commodityCode: 'CMD-102',
        commodityName: 'Wheat Grain',
        qty: 25,
        unit: 'Mann',
        qtyInMann: 25,
        ratePerUnit: 4100,
        discount: 0,
        totalAmount: 102500,
        receivedAmount: 82500,
        status: 'Posted',
        payments: [
          {
            id: 'AS-3',
            date: '30 Nov 2026',
            reference: 'RCV-AAR-007',
            method: 'Cash',
            amount: 82500,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'AAR-0015',
        date: '28 Nov 2026',
        isoDate: '2026-11-28',
        customerCode: 'CUS-002',
        customerName: 'Ali Traders',
        customerPhone: '0301-7654321',
        commodityCode: 'CMD-102',
        commodityName: 'Wheat Grain',
        qty: 75,
        unit: 'Mann',
        qtyInMann: 75,
        ratePerUnit: 4050,
        discount: 0,
        totalAmount: 303750,
        receivedAmount: 303750,
        status: 'Posted',
        payments: [
          {
            id: 'AS-4',
            date: '28 Nov 2026',
            reference: 'RCV-AAR-006',
            method: 'Bank Transfer',
            amount: 303750,
            recordedBy: 'Hamid Mahmood',
          },
        ],
      },
      {
        id: 'AAR-0014',
        date: '25 Nov 2026',
        isoDate: '2026-11-25',
        customerCode: 'CUS-006',
        customerName: 'Green Farm Supplies',
        customerPhone: '0305-5566778',
        commodityCode: 'CMD-103',
        commodityName: 'Yellow Maize',
        qty: 15,
        unit: 'Mann',
        qtyInMann: 15,
        ratePerUnit: 3000,
        discount: 0,
        totalAmount: 45000,
        receivedAmount: 0,
        status: 'Posted',
        payments: [],
      },
      {
        id: 'AAR-0013',
        date: '23 Nov 2026',
        isoDate: '2026-11-23',
        customerCode: 'CUS-003',
        customerName: 'Ahmed Agriculture',
        customerPhone: '0302-4567890',
        commodityCode: 'CMD-105',
        commodityName: 'Canola / Mustard Seed',
        qty: 55,
        unit: 'Mann',
        qtyInMann: 55,
        ratePerUnit: 7000,
        discount: 0,
        totalAmount: 385000,
        receivedAmount: 174750,
        status: 'Draft',
        payments: [],
      },
    ],
    notifications: [
      {
        id: 'N-1',
        title: 'Wheat Seed 2026 critical',
        description: 'Only 4 bags left in store stock',
        timeAgo: '10 mins ago',
        tone: 'error',
        icon: 'warning',
        read: false,
      },
      {
        id: 'N-2',
        title: 'Aarat Sale settled',
        description: 'Ali Traders paid PKR 120,000',
        timeAgo: '1 hour ago',
        tone: 'secondary',
        icon: 'payments',
        read: false,
      },
      {
        id: 'N-3',
        title: 'Farmer payment due',
        description: 'Haji Boota — PKR 159,250 unpaid',
        timeAgo: '2 hours ago',
        tone: 'tertiary',
        icon: 'agriculture',
        read: false,
      },
    ],
  };
}

class MockStore {
  public db: StoreDatabase = createInitialDb();

  public markAllNotificationsRead(): void {
    this.db.notifications = this.db.notifications.map((n) => ({ ...n, read: true }));
  }

  public getDashboardTransactions(): DashboardTransactionRow[] {
    const storeSales: DashboardTransactionRow[] = this.db.sales.slice(0, 3).map((s) => {
      const rem = Math.max(0, s.totalAmount - s.receivedAmount);
      return {
        id: s.id,
        date: s.date,
        partyName: s.customerName,
        txType: 'Sale',
        division: 'store',
        divisionLabel: 'Agriculture Store',
        amount: s.totalAmount,
        paymentStatus: s.receivedAmount === 0 ? 'Unpaid' : rem === 0 ? 'Paid' : 'Partial',
        targetRoute: `/sales/${s.id}`,
      };
    });
    const storePurch: DashboardTransactionRow[] = this.db.purchases.slice(0, 1).map((p) => {
      const rem = Math.max(0, p.totalAmount - p.paidAmount);
      return {
        id: p.id,
        date: p.date,
        partyName: p.supplierName,
        txType: 'Purchase',
        division: 'store',
        divisionLabel: 'Agriculture Store',
        amount: p.totalAmount,
        paymentStatus: p.paidAmount === 0 ? 'Unpaid' : rem === 0 ? 'Paid' : 'Partial',
        targetRoute: `/purchases/${p.id}`,
      };
    });
    const aaratPurch: DashboardTransactionRow[] = this.db.aaratPurchases.slice(0, 1).map((p) => {
      const ded = p.deductions.reduce((acc, d) => acc + d.amount, 0);
      const net = Math.max(0, p.grossAmount - ded);
      const rem = Math.max(0, net - p.paidAmount);
      return {
        id: p.id,
        date: p.date,
        partyName: `${p.farmerName} (Farmer)`,
        txType: 'Farmer Purchase',
        division: 'aarat',
        divisionLabel: 'Aarat Trading',
        amount: net,
        paymentStatus: p.paidAmount === 0 ? 'Unpaid' : rem === 0 ? 'Paid' : 'Partial',
        targetRoute: `/aarat/purchases/${p.id}`,
      };
    });
    const aaratSale: DashboardTransactionRow[] = this.db.aaratSales.slice(0, 1).map((s) => {
      const rem = Math.max(0, s.totalAmount - s.receivedAmount);
      return {
        id: s.id,
        date: s.date,
        partyName: s.customerName,
        txType: 'Aarat Sale',
        division: 'aarat',
        divisionLabel: 'Aarat Trading',
        amount: s.totalAmount,
        paymentStatus: s.receivedAmount === 0 ? 'Unpaid' : rem === 0 ? 'Paid' : 'Partial',
        targetRoute: `/aarat/sales/${s.id}`,
      };
    });
    return [...storeSales, ...storePurch, ...aaratPurch, ...aaratSale];
  }

  public saveSale(payload: Omit<SaleRecord, 'id' | 'payments'> & { id?: string }): SaleRecord {
    const isEdit = Boolean(payload.id);
    const id = payload.id || `INV-00${86 + this.db.sales.length}`;
    const existing = isEdit ? this.db.sales.find((s) => s.id === id) : undefined;
    const record: SaleRecord = {
      ...payload,
      id,
      totalAmount: roundPKR(payload.totalAmount),
      receivedAmount: roundPKR(payload.receivedAmount),
      payments: existing?.payments ? [...existing.payments] : [],
    };

    if (!isEdit && record.receivedAmount > 0 && record.status === 'Posted') {
      record.payments.push({
        id: `SP-${Date.now()}`,
        date: record.date,
        reference: `RCV-${Math.floor(100 + Math.random() * 900)}`,
        method: 'Cash',
        amount: record.receivedAmount,
        recordedBy: 'Hamid Mahmood',
      });
    }

    if (isEdit && existing) {
      this.db.sales = this.db.sales.map((s) => (s.id === id ? record : s));
    } else {
      this.db.sales = [record, ...this.db.sales];
    }

    if (record.status === 'Posted' && !isEdit) {
      record.items.forEach((item) => {
        const prod = this.db.products.find((p) => p.code === item.productCode);
        if (prod) {
          prod.availableQty = Math.max(0, prod.availableQty - item.qty);
          this.db.stockMovements.unshift({
            id: `SM-${Date.now()}-${item.productCode}`,
            productCode: prod.code,
            date: record.date,
            reference: record.id,
            type: 'Sale',
            partyOrDescription: record.customerName,
            qtyIn: 0,
            qtyOut: item.qty,
            balanceAfter: prod.availableQty,
          });
        }
      });

      const cust = this.db.customers.find((c) => c.code === record.customerCode);
      const remaining = Math.max(0, record.totalAmount - record.receivedAmount);
      if (cust) {
        cust.storeBalance = roundPKR(cust.storeBalance + remaining);
        cust.lastTx = record.date;
        cust.isoDate = record.isoDate;
        this.db.khataEntries.push({
          id: `KE-${Date.now()}-D`,
          partyCode: cust.code,
          partyType: 'customer',
          date: record.date,
          reference: record.id,
          division: 'Agriculture Store',
          description: `Store Sale (${record.items.length} items)`,
          debit: record.totalAmount,
          credit: 0,
          runningBalance: cust.storeBalance + cust.aaratBalance + record.receivedAmount,
          recordedBy: 'Hamid Mahmood',
        });
        if (record.receivedAmount > 0) {
          this.db.khataEntries.push({
            id: `KE-${Date.now()}-C`,
            partyCode: cust.code,
            partyType: 'customer',
            date: record.date,
            reference: `RCV-${record.id}`,
            division: 'Agriculture Store',
            description: `Initial Receipt on ${record.id}`,
            debit: 0,
            credit: record.receivedAmount,
            runningBalance: cust.storeBalance + cust.aaratBalance,
            method: 'Cash',
            recordedBy: 'Hamid Mahmood',
          });
        }
      }
    }

    return record;
  }

  public receiveSalePayment(
    saleId: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    reference: string,
    notes?: string,
  ): void {
    const sale = this.db.sales.find((s) => s.id === saleId);
    if (!sale) throw new Error('Sale invoice not found');
    const cleanAmt = roundPKR(amount);
    const remaining = Math.max(0, sale.totalAmount - sale.receivedAmount);
    if (cleanAmt <= 0 || cleanAmt > remaining) {
      throw new Error('Invalid payment amount');
    }
    sale.receivedAmount += cleanAmt;
    const payRef = reference || `RCV-${Math.floor(100 + Math.random() * 900)}`;
    sale.payments.push({
      id: `SP-${Date.now()}`,
      date,
      reference: payRef,
      method,
      amount: cleanAmt,
      recordedBy: 'Hamid Mahmood',
      notes,
    });

    const cust = this.db.customers.find((c) => c.code === sale.customerCode);
    if (cust) {
      cust.storeBalance = Math.max(0, cust.storeBalance - cleanAmt);
      cust.lastTx = date;
      this.db.khataEntries.push({
        id: `KE-${Date.now()}`,
        partyCode: cust.code,
        partyType: 'customer',
        date,
        reference: payRef,
        division: 'Agriculture Store',
        description: `Payment Received on ${sale.id}`,
        debit: 0,
        credit: cleanAmt,
        runningBalance: cust.storeBalance + cust.aaratBalance,
        method,
        recordedBy: 'Hamid Mahmood',
      });
    }
  }

  public reverseSale(saleId: string): void {
    const sale = this.db.sales.find((s) => s.id === saleId);
    if (!sale || sale.status === 'Reversed') return;
    if (sale.status === 'Posted') {
      sale.items.forEach((item) => {
        const prod = this.db.products.find((p) => p.code === item.productCode);
        if (prod) {
          prod.availableQty += item.qty;
          this.db.stockMovements.unshift({
            id: `SM-${Date.now()}-${item.productCode}`,
            productCode: prod.code,
            date: todayFormatted().display,
            reference: `REV-${sale.id}`,
            type: 'Reversal',
            partyOrDescription: `Reversed Sale ${sale.id}`,
            qtyIn: item.qty,
            qtyOut: 0,
            balanceAfter: prod.availableQty,
          });
        }
      });
      const cust = this.db.customers.find((c) => c.code === sale.customerCode);
      const remaining = Math.max(0, sale.totalAmount - sale.receivedAmount);
      if (cust) {
        cust.storeBalance = Math.max(0, cust.storeBalance - remaining);
        this.db.khataEntries.push({
          id: `KE-${Date.now()}`,
          partyCode: cust.code,
          partyType: 'customer',
          date: todayFormatted().display,
          reference: `REV-${sale.id}`,
          division: 'Agriculture Store',
          description: `Sale Reversal (${sale.id})`,
          debit: 0,
          credit: remaining,
          runningBalance: cust.storeBalance + cust.aaratBalance,
          recordedBy: 'Hamid Mahmood',
        });
      }
    }
    sale.status = 'Reversed';
  }

  public savePurchase(
    payload: Omit<PurchaseRecord, 'id' | 'payments'> & { id?: string },
  ): PurchaseRecord {
    const isEdit = Boolean(payload.id);
    const id = payload.id || `PUR-00${26 + this.db.purchases.length}`;
    const existing = isEdit ? this.db.purchases.find((p) => p.id === id) : undefined;
    const record: PurchaseRecord = {
      ...payload,
      id,
      totalAmount: roundPKR(payload.totalAmount),
      paidAmount: roundPKR(payload.paidAmount),
      payments: existing?.payments ? [...existing.payments] : [],
    };
    if (!isEdit && record.paidAmount > 0 && record.status === 'Posted') {
      record.payments.push({
        id: `PP-${Date.now()}`,
        date: record.date,
        reference: `PAY-${Math.floor(100 + Math.random() * 900)}`,
        method: 'Cash',
        amount: record.paidAmount,
        recordedBy: 'Hamid Mahmood',
      });
    }
    if (isEdit) {
      this.db.purchases = this.db.purchases.map((p) => (p.id === id ? record : p));
    } else {
      this.db.purchases = [record, ...this.db.purchases];
    }

    if (record.status === 'Posted' && !isEdit) {
      record.items.forEach((item) => {
        const prod = this.db.products.find((p) => p.code === item.productCode);
        if (prod) {
          prod.availableQty += item.qty;
          prod.purchasePrice = item.rate;
          this.db.stockMovements.unshift({
            id: `SM-${Date.now()}-${item.productCode}`,
            productCode: prod.code,
            date: record.date,
            reference: record.id,
            type: 'Purchase',
            partyOrDescription: record.supplierName,
            qtyIn: item.qty,
            qtyOut: 0,
            balanceAfter: prod.availableQty,
          });
        }
      });
      const sup = this.db.suppliers.find((s) => s.code === record.supplierCode);
      const remaining = Math.max(0, record.totalAmount - record.paidAmount);
      if (sup) {
        sup.currentBalance = roundPKR(sup.currentBalance + remaining);
        sup.lastTx = record.date;
        sup.isoDate = record.isoDate;
        this.db.khataEntries.push({
          id: `KE-${Date.now()}`,
          partyCode: sup.code,
          partyType: 'supplier',
          date: record.date,
          reference: record.id,
          description: `Store Purchase (${record.items.length} items)`,
          debit: record.paidAmount,
          credit: record.totalAmount,
          runningBalance: sup.currentBalance,
          recordedBy: 'Hamid Mahmood',
        });
      }
    }
    return record;
  }

  public makePurchasePayment(
    purchaseId: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    reference: string,
    notes?: string,
  ): void {
    const pur = this.db.purchases.find((p) => p.id === purchaseId);
    if (!pur) throw new Error('Purchase not found');
    const cleanAmt = roundPKR(amount);
    const rem = Math.max(0, pur.totalAmount - pur.paidAmount);
    if (cleanAmt <= 0 || cleanAmt > rem) throw new Error('Invalid payment amount');
    pur.paidAmount += cleanAmt;
    const payRef = reference || `PAY-${Math.floor(100 + Math.random() * 900)}`;
    pur.payments.push({
      id: `PP-${Date.now()}`,
      date,
      reference: payRef,
      method,
      amount: cleanAmt,
      recordedBy: 'Hamid Mahmood',
      notes,
    });
    const sup = this.db.suppliers.find((s) => s.code === pur.supplierCode);
    if (sup) {
      sup.currentBalance = Math.max(0, sup.currentBalance - cleanAmt);
      sup.lastTx = date;
      this.db.khataEntries.push({
        id: `KE-${Date.now()}`,
        partyCode: sup.code,
        partyType: 'supplier',
        date,
        reference: payRef,
        description: `Payment Made Against ${pur.id}`,
        debit: cleanAmt,
        credit: 0,
        runningBalance: sup.currentBalance,
        method,
        recordedBy: 'Hamid Mahmood',
      });
    }
  }

  public reversePurchase(purchaseId: string): void {
    const pur = this.db.purchases.find((p) => p.id === purchaseId);
    if (!pur || pur.status === 'Reversed') return;
    if (pur.status === 'Posted') {
      pur.items.forEach((item) => {
        const prod = this.db.products.find((p) => p.code === item.productCode);
        if (prod) {
          prod.availableQty = Math.max(0, prod.availableQty - item.qty);
          this.db.stockMovements.unshift({
            id: `SM-${Date.now()}-${item.productCode}`,
            productCode: prod.code,
            date: todayFormatted().display,
            reference: `REV-${pur.id}`,
            type: 'Reversal',
            partyOrDescription: `Reversed Purchase ${pur.id}`,
            qtyIn: 0,
            qtyOut: item.qty,
            balanceAfter: prod.availableQty,
          });
        }
      });
      const sup = this.db.suppliers.find((s) => s.code === pur.supplierCode);
      const rem = Math.max(0, pur.totalAmount - pur.paidAmount);
      if (sup) {
        sup.currentBalance = Math.max(0, sup.currentBalance - rem);
      }
    }
    pur.status = 'Reversed';
  }

  public saveProduct(payload: Omit<Product, 'id'> & { isEdit?: boolean }): Product {
    const existing = this.db.products.find((p) => p.code === payload.code);
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    const created: Product = { ...payload, id: String(this.db.products.length + 1) };
    this.db.products = [created, ...this.db.products];
    if (created.availableQty > 0) {
      this.db.stockMovements.unshift({
        id: `SM-${Date.now()}`,
        productCode: created.code,
        date: todayFormatted().display,
        reference: `OPEN-${created.code}`,
        type: 'Opening',
        partyOrDescription: 'Initial Opening Stock',
        qtyIn: created.availableQty,
        qtyOut: 0,
        balanceAfter: created.availableQty,
      });
    }
    return created;
  }

  public adjustProductStock(
    productCode: string,
    mode: 'Reduce Stock (−)',
    qty: number,
    reason: string,
  ): void {
    const prod = this.db.products.find((p) => p.code === productCode);
    if (!prod) throw new Error('Product not found');
    const prev = prod.availableQty;
    const next = mode === 'Reduce Stock (−)' ? Math.max(0, prev - qty) : prev;

    const delta = next - prev;
    prod.availableQty = next;
    this.db.stockMovements.unshift({
      id: `SM-${Date.now()}`,
      productCode: prod.code,
      date: todayFormatted().display,
      reference: `ADJ-${Math.floor(100 + Math.random() * 900)}`,
      type: 'Adjustment',
      partyOrDescription: reason,
      qtyIn: delta > 0 ? delta : 0,
      qtyOut: delta < 0 ? Math.abs(delta) : 0,
      balanceAfter: next,
    });
  }

  public toggleProductStatus(productCode: string): Product | undefined {
    const prod = this.db.products.find((p) => p.code === productCode);
    if (prod) {
      prod.status = prod.status === 'Active' ? 'Inactive' : 'Active';
    }
    return prod;
  }

  public addCustomer(payload: {
    name: string;
    phone: string;
    address: string;
    openingBalance: number;
    openingAaratBalance?: number;
    openingDate?: string;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Customer {
    const code = `CUS-00${this.db.customers.length + 1}`;
    const c: Customer = {
      code,
      initials: makeInitials(payload.name),
      name: payload.name,
      phone: payload.phone,
      address: payload.address,
      openingStoreBalance: roundPKR(payload.openingBalance),
      openingAaratBalance: roundPKR(payload.openingAaratBalance ?? 0),
      storeBalance: roundPKR(payload.openingBalance),
      aaratBalance: roundPKR(payload.openingAaratBalance ?? 0),
      lastTx: payload.openingDate || todayFormatted().display,
      isoDate: payload.openingDate || todayFormatted().iso,
      status: payload.status,
      notes: payload.notes,
    };
    this.db.customers = [c, ...this.db.customers];
    if (c.storeBalance > 0) {
      this.db.khataEntries.push({
        id: `KE-${Date.now()}`,
        partyCode: c.code,
        partyType: 'customer',
        date: todayFormatted().display,
        reference: `OPEN-${c.code}`,
        division: 'Agriculture Store',
        description: 'Opening Receivable Balance',
        debit: c.storeBalance,
        credit: 0,
        runningBalance: c.storeBalance,
        recordedBy: 'Hamid Mahmood',
      });
    }
    return c;
  }

  public updateCustomer(
    customerCode: string,
    payload: {
      name: string;
      phone: string;
      address: string;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Customer {
    const cust = this.db.customers.find((c) => c.code === customerCode);
    if (!cust) throw new Error('Customer not found');
    cust.name = payload.name;
    cust.initials = makeInitials(payload.name);
    cust.phone = payload.phone;
    cust.address = payload.address;
    cust.status = payload.status;
    cust.notes = payload.notes;
    return { ...cust };
  }

  public toggleCustomerStatus(customerCode: string): Customer {
    const cust = this.db.customers.find((c) => c.code === customerCode);
    if (!cust) throw new Error('Customer not found');
    cust.status = cust.status === 'Active' ? 'Inactive' : 'Active';
    return { ...cust };
  }

  public receiveCustomerPayment(
    customerCode: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    division: 'Agriculture Store' | 'Aarat Trading',
    reference: string,
  ): void {
    const cust = this.db.customers.find((c) => c.code === customerCode);
    if (!cust) throw new Error('Customer not found');
    const cleanAmt = roundPKR(amount);
    if (division === 'Agriculture Store') {
      cust.storeBalance = Math.max(0, cust.storeBalance - cleanAmt);
    } else {
      cust.aaratBalance = Math.max(0, cust.aaratBalance - cleanAmt);
    }
    cust.lastTx = date;
    this.db.khataEntries.push({
      id: `KE-${Date.now()}`,
      partyCode: cust.code,
      partyType: 'customer',
      date,
      reference: reference || `RCV-${Math.floor(100 + Math.random() * 900)}`,
      division,
      description: `Customer Payment Received (${division})`,
      debit: 0,
      credit: cleanAmt,
      runningBalance: cust.storeBalance + cust.aaratBalance,
      method,
      recordedBy: 'Hamid Mahmood',
    });
  }

  public addSupplier(payload: {
    name: string;
    contactPerson?: string;
    phone: string;
    address: string;
    openingBalance: number;
    openingDate?: string;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Supplier {
    const code = `SUP-00${this.db.suppliers.length + 1}`;
    const s: Supplier = {
      code,
      initials: makeInitials(payload.name),
      name: payload.name,
      contactPerson: payload.contactPerson,
      phone: payload.phone,
      address: payload.address,
      openingBalance: roundPKR(payload.openingBalance),
      currentBalance: roundPKR(payload.openingBalance),
      lastTx: payload.openingDate || todayFormatted().display,
      isoDate: payload.openingDate || todayFormatted().iso,
      status: payload.status,
      notes: payload.notes,
    };
    this.db.suppliers = [s, ...this.db.suppliers];
    return s;
  }

  public updateSupplier(
    supplierCode: string,
    payload: {
      name: string;
      contactPerson?: string;
      phone: string;
      address: string;
      status: 'Active' | 'Inactive';
      notes?: string;
    },
  ): Supplier {
    const sup = this.db.suppliers.find((s) => s.code === supplierCode);
    if (!sup) throw new Error('Supplier not found');
    sup.name = payload.name;
    sup.initials = makeInitials(payload.name);
    sup.contactPerson = payload.contactPerson;
    sup.phone = payload.phone;
    sup.address = payload.address;
    sup.status = payload.status;
    sup.notes = payload.notes;
    return { ...sup };
  }

  public toggleSupplierStatus(supplierCode: string): Supplier {
    const sup = this.db.suppliers.find((s) => s.code === supplierCode);
    if (!sup) throw new Error('Supplier not found');
    sup.status = sup.status === 'Active' ? 'Inactive' : 'Active';
    return { ...sup };
  }

  public makeSupplierPayment(
    supplierCode: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    reference: string,
  ): void {
    const sup = this.db.suppliers.find((s) => s.code === supplierCode);
    if (!sup) throw new Error('Supplier not found');
    const cleanAmt = roundPKR(amount);
    sup.currentBalance = Math.max(0, sup.currentBalance - cleanAmt);
    sup.lastTx = date;
    this.db.khataEntries.push({
      id: `KE-${Date.now()}`,
      partyCode: sup.code,
      partyType: 'supplier',
      date,
      reference: reference || `PAY-${Math.floor(100 + Math.random() * 900)}`,
      description: 'Supplier Khata Payment',
      debit: cleanAmt,
      credit: 0,
      runningBalance: sup.currentBalance,
      method,
      recordedBy: 'Hamid Mahmood',
    });
  }

  public saveFarmer(payload: {
    code?: string;
    name: string;
    phone: string;
    village: string;
    openingBalance: number;
    status: 'Active' | 'Inactive';
    notes?: string;
  }): Farmer {
    if (payload.code) {
      const existing = this.db.farmers.find((f) => f.code === payload.code);
      if (existing) {
        existing.name = payload.name;
        existing.initials = makeInitials(payload.name);
        existing.phone = payload.phone;
        existing.village = payload.village;
        existing.status = payload.status;
        existing.notes = payload.notes;
        return existing;
      }
    }
    const code = `FRM-00${this.db.farmers.length + 1}`;
    const f: Farmer = {
      code,
      initials: makeInitials(payload.name),
      name: payload.name,
      phone: payload.phone,
      village: payload.village,
      openingBalance: roundPKR(payload.openingBalance),
      currentPayable: roundPKR(payload.openingBalance),
      lastPurchase: todayFormatted().display,
      isoDate: todayFormatted().iso,
      status: payload.status,
      notes: payload.notes,
    };
    this.db.farmers = [f, ...this.db.farmers];
    return f;
  }

  public makeFarmerPayment(
    farmerCode: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    reference: string,
  ): void {
    const frm = this.db.farmers.find((f) => f.code === farmerCode);
    if (!frm) throw new Error('Farmer not found');
    const cleanAmt = roundPKR(amount);
    frm.currentPayable = Math.max(0, frm.currentPayable - cleanAmt);
    frm.lastPurchase = date;
    this.db.khataEntries.push({
      id: `KE-${Date.now()}`,
      partyCode: frm.code,
      partyType: 'farmer',
      date,
      reference: reference || `PAY-FRM-${Math.floor(100 + Math.random() * 900)}`,
      description: 'Payment Made to Farmer',
      deductions: 0,
      debit: cleanAmt,
      credit: 0,
      runningBalance: frm.currentPayable,
      method,
      recordedBy: 'Hamid Mahmood',
    });
  }

  public saveAaratPurchase(
    payload: Omit<AaratPurchase, 'id' | 'payments'> & { id?: string },
  ): AaratPurchase {
    const isEdit = Boolean(payload.id);
    const id = payload.id || `ARP-00${43 + this.db.aaratPurchases.length}`;
    const existing = isEdit ? this.db.aaratPurchases.find((p) => p.id === id) : undefined;
    const record: AaratPurchase = {
      ...payload,
      id,
      grossAmount: roundPKR(payload.grossAmount),
      paidAmount: roundPKR(payload.paidAmount),
      payments: existing?.payments ? [...existing.payments] : [],
    };
    if (!isEdit && record.paidAmount > 0 && record.status === 'Posted') {
      record.payments.push({
        id: `AP-${Date.now()}`,
        date: record.date,
        reference: `PAY-ARP-${Math.floor(100 + Math.random() * 900)}`,
        method: 'Cash',
        amount: record.paidAmount,
        recordedBy: 'Hamid Mahmood',
      });
    }
    if (isEdit) {
      this.db.aaratPurchases = this.db.aaratPurchases.map((p) => (p.id === id ? record : p));
    } else {
      this.db.aaratPurchases = [record, ...this.db.aaratPurchases];
    }

    if (record.status === 'Posted' && !isEdit) {
      const netMann = Math.round((record.netWeightKg / 40) * 100) / 100;
      const cmd = this.db.commodities.find((c) => c.code === record.commodityCode);
      if (cmd) {
        cmd.availMann = Math.round((cmd.availMann + netMann) * 100) / 100;
        this.db.commodityMovements.unshift({
          id: `CM-${Date.now()}`,
          commodityCode: cmd.code,
          date: record.date,
          reference: record.id,
          type: 'Aarat Purchase',
          partyOrDescription: record.farmerName,
          qtyChangeMann: netMann,
          balanceAfterMann: cmd.availMann,
        });
      }
      const ded = record.deductions.reduce((s, d) => s + d.amount, 0);
      const netPayable = Math.max(0, record.grossAmount - ded);
      const rem = Math.max(0, netPayable - record.paidAmount);
      const frm = this.db.farmers.find((f) => f.code === record.farmerCode);
      if (frm) {
        frm.currentPayable = roundPKR(frm.currentPayable + rem);
        frm.lastPurchase = record.date;
        frm.isoDate = record.isoDate;
        this.db.khataEntries.push({
          id: `KE-${Date.now()}`,
          partyCode: frm.code,
          partyType: 'farmer',
          date: record.date,
          reference: record.id,
          description: `${record.commodityName} (${netMann} Mann)`,
          deductions: ded,
          debit: record.paidAmount,
          credit: netPayable,
          runningBalance: frm.currentPayable,
          recordedBy: 'Hamid Mahmood',
        });
      }
    }
    return record;
  }

  public makeAaratPurchasePayment(
    purchaseId: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    reference: string,
  ): void {
    const arp = this.db.aaratPurchases.find((p) => p.id === purchaseId);
    if (!arp) throw new Error('Aarat purchase not found');
    const ded = arp.deductions.reduce((s, d) => s + d.amount, 0);
    const net = Math.max(0, arp.grossAmount - ded);
    const rem = Math.max(0, net - arp.paidAmount);
    const cleanAmt = roundPKR(amount);
    if (cleanAmt <= 0 || cleanAmt > rem) throw new Error('Invalid payment amount');
    arp.paidAmount += cleanAmt;
    const payRef = reference || `PAY-ARP-${Math.floor(100 + Math.random() * 900)}`;
    arp.payments.push({
      id: `AP-${Date.now()}`,
      date,
      reference: payRef,
      method,
      amount: cleanAmt,
      recordedBy: 'Hamid Mahmood',
    });
    const frm = this.db.farmers.find((f) => f.code === arp.farmerCode);
    if (frm) {
      frm.currentPayable = Math.max(0, frm.currentPayable - cleanAmt);
      this.db.khataEntries.push({
        id: `KE-${Date.now()}`,
        partyCode: frm.code,
        partyType: 'farmer',
        date,
        reference: payRef,
        description: `Farmer Payment Against ${arp.id}`,
        deductions: 0,
        debit: cleanAmt,
        credit: 0,
        runningBalance: frm.currentPayable,
        method,
        recordedBy: 'Hamid Mahmood',
      });
    }
  }

  public reverseAaratPurchase(purchaseId: string): void {
    const arp = this.db.aaratPurchases.find((p) => p.id === purchaseId);
    if (!arp || arp.status === 'Reversed') return;
    if (arp.status === 'Posted') {
      const netMann = Math.round((arp.netWeightKg / 40) * 100) / 100;
      const cmd = this.db.commodities.find((c) => c.code === arp.commodityCode);
      if (cmd) {
        cmd.availMann = Math.max(0, Math.round((cmd.availMann - netMann) * 100) / 100);
        this.db.commodityMovements.unshift({
          id: `CM-${Date.now()}`,
          commodityCode: cmd.code,
          date: todayFormatted().display,
          reference: `REV-${arp.id}`,
          type: 'Reversal',
          partyOrDescription: `Reversed ${arp.id}`,
          qtyChangeMann: -netMann,
          balanceAfterMann: cmd.availMann,
        });
      }
      const ded = arp.deductions.reduce((s, d) => s + d.amount, 0);
      const rem = Math.max(0, Math.max(0, arp.grossAmount - ded) - arp.paidAmount);
      const frm = this.db.farmers.find((f) => f.code === arp.farmerCode);
      if (frm) frm.currentPayable = Math.max(0, frm.currentPayable - rem);
    }
    arp.status = 'Reversed';
  }

  public saveCommodity(payload: Commodity): Commodity {
    const existing = this.db.commodities.find((c) => c.code === payload.code);
    if (existing) {
      Object.assign(existing, payload);
      return existing;
    }
    this.db.commodities = [payload, ...this.db.commodities];
    if (payload.availMann > 0) {
      this.db.commodityMovements.unshift({
        id: `CM-${Date.now()}`,
        commodityCode: payload.code,
        date: todayFormatted().display,
        reference: `OPEN-${payload.code}`,
        type: 'Opening',
        partyOrDescription: 'Initial Commodity Stock',
        qtyChangeMann: payload.availMann,
        balanceAfterMann: payload.availMann,
      });
    }
    return payload;
  }

  public adjustCommodityStock(
    commodityCode: string,
    mode: 'Reduce Stock (−)',
    qtyMann: number,
    reason: string,
  ): void {
    const cmd = this.db.commodities.find((c) => c.code === commodityCode);
    if (!cmd) throw new Error('Commodity not found');
    const prev = cmd.availMann;
    let next = mode === 'Reduce Stock (−)' ? Math.max(0, prev - qtyMann) : prev;
    next = Math.round(next * 100) / 100;
    const delta = Math.round((next - prev) * 100) / 100;
    cmd.availMann = next;
    this.db.commodityMovements.unshift({
      id: `CM-${Date.now()}`,
      commodityCode: cmd.code,
      date: todayFormatted().display,
      reference: `ADJ-${Math.floor(100 + Math.random() * 900)}`,
      type: 'Adjustment',
      partyOrDescription: reason,
      qtyChangeMann: delta,
      balanceAfterMann: next,
    });
  }

  public saveAaratSale(
    payload: Omit<AaratSale, 'id' | 'payments'> & { id?: string },
  ): AaratSale {
    const isEdit = Boolean(payload.id);
    const id = payload.id || `AAR-00${19 + this.db.aaratSales.length}`;
    const existing = isEdit ? this.db.aaratSales.find((s) => s.id === id) : undefined;
    const record: AaratSale = {
      ...payload,
      id,
      totalAmount: roundPKR(payload.totalAmount),
      receivedAmount: roundPKR(payload.receivedAmount),
      payments: existing?.payments ? [...existing.payments] : [],
    };
    if (!isEdit && record.receivedAmount > 0 && record.status === 'Posted') {
      record.payments.push({
        id: `AS-${Date.now()}`,
        date: record.date,
        reference: `RCV-AAR-${Math.floor(100 + Math.random() * 900)}`,
        method: 'Cash',
        amount: record.receivedAmount,
        recordedBy: 'Hamid Mahmood',
      });
    }
    if (isEdit) {
      this.db.aaratSales = this.db.aaratSales.map((s) => (s.id === id ? record : s));
    } else {
      this.db.aaratSales = [record, ...this.db.aaratSales];
    }

    if (record.status === 'Posted' && !isEdit) {
      const cmd = this.db.commodities.find((c) => c.code === record.commodityCode);
      if (cmd) {
        cmd.availMann = Math.max(0, Math.round((cmd.availMann - record.qtyInMann) * 100) / 100);
        this.db.commodityMovements.unshift({
          id: `CM-${Date.now()}`,
          commodityCode: cmd.code,
          date: record.date,
          reference: record.id,
          type: 'Aarat Sale',
          partyOrDescription: record.customerName,
          qtyChangeMann: -record.qtyInMann,
          balanceAfterMann: cmd.availMann,
        });
      }
      const cust = this.db.customers.find((c) => c.code === record.customerCode);
      const rem = Math.max(0, record.totalAmount - record.receivedAmount);
      if (cust) {
        cust.aaratBalance = roundPKR(cust.aaratBalance + rem);
        cust.lastTx = record.date;
        this.db.khataEntries.push({
          id: `KE-${Date.now()}`,
          partyCode: cust.code,
          partyType: 'customer',
          date: record.date,
          reference: record.id,
          division: 'Aarat Trading',
          description: `${record.commodityName} (${record.qty} ${record.unit})`,
          debit: record.totalAmount,
          credit: record.receivedAmount,
          runningBalance: cust.storeBalance + cust.aaratBalance,
          recordedBy: 'Hamid Mahmood',
        });
      }
    }
    return record;
  }

  public receiveAaratSalePayment(
    saleId: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    reference: string,
  ): void {
    const sale = this.db.aaratSales.find((s) => s.id === saleId);
    if (!sale) throw new Error('Aarat sale not found');
    const rem = Math.max(0, sale.totalAmount - sale.receivedAmount);
    const cleanAmt = roundPKR(amount);
    if (cleanAmt <= 0 || cleanAmt > rem) throw new Error('Invalid payment amount');
    sale.receivedAmount += cleanAmt;
    const payRef = reference || `RCV-AAR-${Math.floor(100 + Math.random() * 900)}`;
    sale.payments.push({
      id: `AS-${Date.now()}`,
      date,
      reference: payRef,
      method,
      amount: cleanAmt,
      recordedBy: 'Hamid Mahmood',
    });
    const cust = this.db.customers.find((c) => c.code === sale.customerCode);
    if (cust) {
      cust.aaratBalance = Math.max(0, cust.aaratBalance - cleanAmt);
      this.db.khataEntries.push({
        id: `KE-${Date.now()}`,
        partyCode: cust.code,
        partyType: 'customer',
        date,
        reference: payRef,
        division: 'Aarat Trading',
        description: `Payment Received on ${sale.id}`,
        debit: 0,
        credit: cleanAmt,
        runningBalance: cust.storeBalance + cust.aaratBalance,
        method,
        recordedBy: 'Hamid Mahmood',
      });
    }
  }

  public reverseAaratSale(saleId: string): void {
    const sale = this.db.aaratSales.find((s) => s.id === saleId);
    if (!sale || sale.status === 'Reversed') return;
    if (sale.status === 'Posted') {
      const cmd = this.db.commodities.find((c) => c.code === sale.commodityCode);
      if (cmd) {
        cmd.availMann = Math.round((cmd.availMann + sale.qtyInMann) * 100) / 100;
        this.db.commodityMovements.unshift({
          id: `CM-${Date.now()}`,
          commodityCode: cmd.code,
          date: todayFormatted().display,
          reference: `REV-${sale.id}`,
          type: 'Reversal',
          partyOrDescription: `Reversed ${sale.id}`,
          qtyChangeMann: sale.qtyInMann,
          balanceAfterMann: cmd.availMann,
        });
      }
      const cust = this.db.customers.find((c) => c.code === sale.customerCode);
      const rem = Math.max(0, sale.totalAmount - sale.receivedAmount);
      if (cust) cust.aaratBalance = Math.max(0, cust.aaratBalance - rem);
    }
    sale.status = 'Reversed';
  }
}

export const mockStore = new MockStore();
