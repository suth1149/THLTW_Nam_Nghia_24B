'use client';

export default function TrashToggle({
    showTrashed = false,
    onChange,
    activeCount,
    trashedCount,
    activeLabel = 'Đang hoạt động',
    trashedLabel = 'Thùng rác',
}) {
    return (
        <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-white p-1 text-xs font-semibold">
            <button
                type="button"
                onClick={() => onChange?.(false)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${!showTrashed
                        ? 'bg-[#BFDBFE] text-[#1E3A8A]'
                        : 'text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
            >
                <span>{activeLabel}</span>
                {typeof activeCount === 'number' && (
                    <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${!showTrashed
                                ? 'bg-white/70 text-[#1E3A8A]'
                                : 'bg-[#F1F5F9] text-[#64748B]'
                            }`}
                    >
                        {activeCount}
                    </span>
                )}
            </button>

            <button
                type="button"
                onClick={() => onChange?.(true)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${showTrashed
                        ? 'bg-[#BFDBFE] text-[#1E3A8A]'
                        : 'text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
            >
                <span>{trashedLabel}</span>
                {typeof trashedCount === 'number' && (
                    <span
                        className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${showTrashed
                                ? 'bg-white/70 text-[#1E3A8A]'
                                : 'bg-[#F1F5F9] text-[#64748B]'
                            }`}
                    >
                        {trashedCount}
                    </span>
                )}
            </button>
        </div>
    );
}