export interface ShipmentGridEmptyStateProps {
  actionLabel?: string;
  description: string;
  onAction?: () => void;
  title: string;
}

export function ShipmentGridEmptyState({
  actionLabel,
  description,
  onAction,
  title,
}: ShipmentGridEmptyStateProps) {
  return (
    <div className="flex min-h-[420px] items-center justify-center px-6 py-12">
      <div className="max-w-md text-center">
        <h3 className="text-sm font-semibold text-[#17202a]">{title}</h3>
        <p className="mt-2 text-sm text-[#5b6675]">{description}</p>
        {actionLabel && onAction ? (
          <button
            className="mt-4 rounded-md border border-[#476887] px-3 py-2 text-sm font-medium text-[#476887]"
            onClick={onAction}
            type="button"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}

export interface ShipmentGridErrorStateProps {
  description: string;
  isRetryDisabled?: boolean;
  onRetry?: () => void;
  retryLabel: string;
  title: string;
}

export function ShipmentGridErrorState({
  description,
  isRetryDisabled = false,
  onRetry,
  retryLabel,
  title,
}: ShipmentGridErrorStateProps) {
  return (
    <div className="flex min-h-[420px] items-center justify-center px-6 py-12">
      <div
        className="max-w-md rounded-md border border-[#f1c6c6] bg-[#fff7f7] p-5 text-center"
        role="alert"
      >
        <h3 className="text-sm font-semibold text-[#8a1f1f]">{title}</h3>
        <p className="mt-2 text-sm text-[#6f3b3b]">{description}</p>
        <button
          className="mt-4 rounded-md border border-[#8a1f1f] px-3 py-2 text-sm font-medium text-[#8a1f1f] disabled:cursor-not-allowed disabled:opacity-50"
          disabled={isRetryDisabled}
          onClick={onRetry}
          type="button"
        >
          {retryLabel}
        </button>
      </div>
    </div>
  );
}
