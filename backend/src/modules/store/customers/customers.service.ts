import { ConflictError, NotFoundError } from '../../../core/errors/AppError.js';
import {
  compareDecimal,
  subMoney,
  toDbMoney,
  toMoneyNumber,
} from '../../../shared/money/money.js';
import { nextDocumentSequence } from '../../../shared/numbering/sequence.js';
import {
  deriveInitials,
  formatDisplayDate,
  toIsoDate,
} from '../../../shared/types/common.js';
import type { KhataLedgerEntryDto } from '../suppliers/suppliers.types.js';
import {
  defaultCustomersRepository,
  type CustomersRepository,
} from './customers.repository.js';
import type {
  CreateCustomerInput,
  ReceiveCustomerPaymentInput,
} from './customers.schema.js';
import type { CustomerDto, StoredCustomer } from './customers.types.js';

export function toCustomerDto(row: StoredCustomer): CustomerDto {
  const effectiveDate = row.lastTxDate ?? row.createdAt;
  const isoDate = toIsoDate(effectiveDate);
  return {
    code: row.code,
    initials: row.initials,
    name: row.name,
    phone: row.phone,
    address: row.address,
    openingStoreBalance: toMoneyNumber(row.openingStoreBalance),
    storeBalance: toMoneyNumber(row.storeBalance),
    aaratBalance: toMoneyNumber(row.aaratBalance),
    lastTx: formatDisplayDate(isoDate),
    isoDate,
    status: row.status,
    notes: row.notes,
  };
}

export class CustomersService {
  private readonly repo: CustomersRepository;

  constructor(repo: CustomersRepository = defaultCustomersRepository) {
    this.repo = repo;
  }

  async list(options?: { search?: string | undefined; limit?: number; offset?: number }): Promise<CustomerDto[]> {
    const rows = await this.repo.list(options);
    return rows.map(toCustomerDto);
  }

  async getByCodeOrName(codeOrName: string): Promise<CustomerDto> {
    const found = await this.repo.findByCodeOrName(codeOrName);
    if (!found) {
      throw new NotFoundError('Customer not found.');
    }
    return toCustomerDto(found);
  }

  async create(input: CreateCustomerInput, recordedByName: string): Promise<CustomerDto> {
    return this.repo.withTransaction(async (txRepo) => {
      const db = txRepo.getDbExecutor();
      const code = await nextDocumentSequence(db, 'CUS', { padLength: 3 });
      const openStoreStr = toDbMoney(input.openingBalance, 'openingBalance');
      const openAaratStr = toDbMoney(input.openingAaratBalance, 'openingAaratBalance');
      const now = new Date();
      const hasStoreOpening = compareDecimal(openStoreStr, 0) > 0;
      const hasAaratOpening = compareDecimal(openAaratStr, 0) > 0;

      const created = await txRepo.create({
        code,
        initials: deriveInitials(input.name),
        name: input.name,
        phone: input.phone,
        address: input.address,
        openingStoreBalance: openStoreStr,
        openingAaratBalance: openAaratStr,
        storeBalance: openStoreStr,
        aaratBalance: openAaratStr,
        lastTxDate: hasStoreOpening || hasAaratOpening ? now : null,
        status: input.status,
        notes: input.notes ?? null,
      });

      if (hasStoreOpening) {
        await txRepo.createStoreKhataEntry({
          customerId: created.id,
          entryDate: toIsoDate(now),
          referenceNo: code,
          entryType: 'Opening',
          description: 'Opening Agriculture Store balance',
          debit: openStoreStr,
          credit: '0.00',
          runningBalance: openStoreStr,
          method: null,
          recordedByName,
        });
      }

      if (hasAaratOpening) {
        await txRepo.createAaratKhataEntry({
          customerId: created.id,
          entryDate: toIsoDate(now),
          referenceNo: code,
          entryType: 'Opening',
          description: 'Opening Aarat Trading balance',
          debit: openAaratStr,
          credit: '0.00',
          runningBalance: openAaratStr,
          method: null,
          recordedByName,
        });
      }

      return toCustomerDto(created);
    });
  }

  async receivePayment(
    code: string,
    input: ReceiveCustomerPaymentInput,
    actor: { userId: string; userName: string },
  ): Promise<CustomerDto> {
    const amountStr = toDbMoney(input.amount, 'amount');

    return this.repo.withTransaction(async (txRepo) => {
      const customer = await txRepo.findByCodeForUpdate(code);
      if (!customer) {
        throw new NotFoundError('Customer not found.');
      }

      const db = txRepo.getDbExecutor();
      const paymentNo = await nextDocumentSequence(db, 'PAY', { padLength: 4 });
      const txDate = new Date(`${input.date}T12:00:00Z`);

      if (input.division === 'Agriculture Store') {
        if (compareDecimal(amountStr, customer.storeBalance) > 0) {
          throw new ConflictError(
            `Payment of PKR ${amountStr} exceeds Store receivable balance of PKR ${customer.storeBalance}.`,
          );
        }

        const nextBalance = toDbMoney(subMoney(customer.storeBalance, amountStr));
        await txRepo.createStorePayment({
          paymentNo,
          customerId: customer.id,
          saleId: null,
          paymentDate: input.date,
          amount: amountStr,
          method: input.method,
          reference: input.reference || paymentNo,
          notes: input.notes ?? null,
          recordedByUserId: actor.userId,
          recordedByName: actor.userName,
        });

        await txRepo.createStoreKhataEntry({
          customerId: customer.id,
          entryDate: input.date,
          referenceNo: input.reference || paymentNo,
          entryType: 'Payment',
          description: `Store payment received via ${input.method}`,
          debit: '0.00',
          credit: amountStr,
          runningBalance: nextBalance,
          method: input.method,
          recordedByName: actor.userName,
        });

        const updated = await txRepo.updateStoreBalance(customer.id, nextBalance, txDate);
        return toCustomerDto(updated);
      }

      // Division: Aarat Trading (strictly isolated balance & ledger)
      if (compareDecimal(amountStr, customer.aaratBalance) > 0) {
        throw new ConflictError(
          `Payment of PKR ${amountStr} exceeds Aarat receivable balance of PKR ${customer.aaratBalance}.`,
        );
      }

      const nextBalance = toDbMoney(subMoney(customer.aaratBalance, amountStr));
      await txRepo.createAaratPayment({
        paymentNo,
        customerId: customer.id,
        saleId: null,
        paymentDate: input.date,
        amount: amountStr,
        method: input.method,
        reference: input.reference || paymentNo,
        notes: input.notes ?? null,
        recordedByUserId: actor.userId,
        recordedByName: actor.userName,
      });

      await txRepo.createAaratKhataEntry({
        customerId: customer.id,
        entryDate: input.date,
        referenceNo: input.reference || paymentNo,
        entryType: 'Payment',
        description: `Aarat payment received via ${input.method}`,
        debit: '0.00',
        credit: amountStr,
        runningBalance: nextBalance,
        method: input.method,
        recordedByName: actor.userName,
      });

      const updated = await txRepo.updateAaratBalance(customer.id, nextBalance, txDate);
      return toCustomerDto(updated);
    });
  }

  async getLedger(
    code: string,
    division: 'store' | 'aarat' | 'all' = 'all',
  ): Promise<KhataLedgerEntryDto[]> {
    const customer = await this.repo.findByCodeOrName(code);
    if (!customer) {
      throw new NotFoundError('Customer not found.');
    }
    return this.repo.listLedgerEntries(customer.id, customer.code, division);
  }
}

export const defaultCustomersService = new CustomersService();
