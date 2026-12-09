export default function WorkspacePageHeading({ label, title, description, icon, actions, id }) {
  const Icon = icon;
  return (
    <header className="staff-page-heading">
      <div className="staff-page-context">
        {Icon && <span className="staff-page-mark" aria-hidden="true"><Icon className="size-5" /></span>}
        <div className="min-w-0">
          <p className="staff-section-label">{label}</p>
          <h1 id={id} className="staff-display staff-page-title mt-1">{title}</h1>
          {description && <p className="staff-description">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
