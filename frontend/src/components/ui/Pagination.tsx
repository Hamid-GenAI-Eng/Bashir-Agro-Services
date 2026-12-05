import React from 'react';

interface PaginationProps {
  totalItems: number;
  pageSize?: number;
  currentPage: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  itemLabel?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  totalItems,
  pageSize = 10,
  currentPage,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  itemLabel = 'records',
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(totalItems, currentPage * pageSize);

  return (
    <footer className="px-5 py-3.5 border-t border-light-outline bg-light-surface-variant flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Showing {start}–{end} of {totalItems} {itemLabel}
        </span>
        {onPageSizeChange && (
          <>
            <label htmlFor="per-page" className="sr-only">
              Rows per page
            </label>
            <select
              id="per-page"
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface font-label text-label-md"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt} per page
                </option>
              ))}
            </select>
          </>
        )}
      </div>

      <nav aria-label="Pagination" className="inline-flex items-center gap-1">
        <button
          type="button"
          disabled={currentPage <= 1}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant disabled:bg-light-surface-variant disabled:text-light-on-surface-variant disabled:cursor-not-allowed font-label text-label-md cursor-pointer"
        >
          Previous
        </button>
        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((page) => (
          <button
            key={page}
            type="button"
            onClick={() => onPageChange(page)}
            className={`px-3 py-1 rounded font-label text-label-md cursor-pointer ${
              page === currentPage
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant'
            }`}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          disabled={currentPage >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          className="px-2.5 py-1 rounded bg-light-surface border border-light-outline text-light-on-surface hover:bg-light-surface-variant disabled:bg-light-surface-variant disabled:text-light-on-surface-variant disabled:cursor-not-allowed font-label text-label-md cursor-pointer"
        >
          Next
        </button>
      </nav>
    </footer>
  );
};
