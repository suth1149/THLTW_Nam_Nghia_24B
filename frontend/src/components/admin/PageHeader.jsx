export default function PageHeader({ title, description, actions = null }) {
    return (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
                <h1 className="text-xl font-bold text-[#0F172A]">{title}</h1>
                {description && (
                    <p className="text-sm text-[#64748B]">{description}</p>
                )}
            </div>
            {actions}
        </div>
    );
}

