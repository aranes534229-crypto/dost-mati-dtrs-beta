import CompanyLogo from "../../../../../components/logo/CompanyLogo";

export default function TrackingHeader() {
  return (
    <header className="border-b border-gray-100 bg-white">
      {/* Same max width and padding as <main> so the logo lines up with the content. */}
      <div className="mx-auto flex w-full max-w-5xl items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <CompanyLogo forceLight size={36} />
        <div className="leading-tight">
          <p className="text-theme-sm font-semibold text-gray-800">
            Document Tracking System
          </p>
          <p className="text-[11px] text-gray-400">Provincial Engineering Office</p>
        </div>
      </div>
    </header>
  );
}
