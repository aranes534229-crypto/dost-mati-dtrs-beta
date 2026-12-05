import PageMeta from "../../../../../components/common/PageMeta";
import { useTrackingPage } from "../hooks/use-tracking-page";
import TrackingContent from "./TrackingContent";
import TrackingError from "./TrackingError";
import TrackingHeader from "./TrackingHeader";
import TrackingSkeleton from "./TrackingSekeleton";

export default function PublicTrackingPage() {
  const page = useTrackingPage();

  return (
    <>
      {/* Never put the token in the title or description. */}
      <PageMeta
        title="Track Document | Document Tracking System"
        description="Public document status tracking for the Provincial Engineering Office."
      />

      <div className="min-h-screen bg-background">
        <TrackingHeader />

        <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          {page.isLoading ? (
            <TrackingSkeleton />
          ) : page.errorKind ? (
            <TrackingError
              kind={page.errorKind}
              message={page.errorMessage}
              onRetry={page.refresh}
            />
          ) : page.data && page.statusInfo ? (
            <TrackingContent
              token={page.token}
              data={page.data}
              info={page.statusInfo}
              lastCheckedAt={page.lastCheckedAt}
              isRefreshing={page.isRefreshing}
              onRefresh={page.refresh}
            />
          ) : null}

          <p className="mt-6 text-center text-theme-xs text-gray-400">
            This is a read-only tracking page. For concerns about your document, please
            contact the Provincial Engineering Office.
          </p>
        </main>
      </div>
    </>
  );
}
