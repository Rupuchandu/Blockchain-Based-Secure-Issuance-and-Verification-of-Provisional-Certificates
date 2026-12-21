import React from 'react';

export function SkeletonRows({ rows = 5 }) {
  return (
    <div className="p-6 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 bg-[#EEF5F2] rounded-[12px]" />
      ))}
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  description = 'There are no items matching your current filters.',
  action = null,
}) {
  return (
    <div className="text-center py-14 px-6">
      <div className="mx-auto w-12 h-12 rounded-full bg-[#DCF5EE] text-[#0B7A60] flex items-center justify-center mb-3 font-display font-bold text-lg">
        0
      </div>
      <h4 className="font-display text-[17px] font-bold text-[#0D2B2C]">{title}</h4>
      <p className="text-sm text-[#5F7A78] mt-1 max-w-md mx-auto">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DataTable({
  columns,
  rows,
  loading = false,
  emptyTitle,
  emptyDescription,
  pagination = null,
  onPageChange = null,
}) {
  if (loading) {
    return <SkeletonRows rows={5} />;
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#D6E5E0] text-xs font-semibold uppercase tracking-wider text-[#5F7A78] bg-[#EEF5F2]/65">
              {columns.map((col) => (
                <th key={col.key} className="py-3.5 px-5 whitespace-nowrap">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D6E5E0] text-sm">
            {rows.map((row, idx) => (
              <tr
                key={row.id || idx}
                style={{ '--stagger-index': Math.min(idx, 10) }}
                className="hover:bg-[#EEF5F2]/55 transition-colors duration-200"
              >
                {columns.map((col) => (
                  <td key={col.key} className="py-4 px-5 text-[#0D2B2C] align-middle">
                    {col.render ? col.render(row) : row[col.key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.total > pagination.limit && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[#D6E5E0] text-xs font-medium text-[#5F7A78]">
          <span>
            Showing {(pagination.page - 1) * pagination.limit + 1}–
            {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange?.(pagination.page - 1)}
              className="pc-btn pc-btn-secondary px-3.5 py-1.5 text-xs disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={pagination.page * pagination.limit >= pagination.total}
              onClick={() => onPageChange?.(pagination.page + 1)}
              className="pc-btn pc-btn-secondary px-3.5 py-1.5 text-xs disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
