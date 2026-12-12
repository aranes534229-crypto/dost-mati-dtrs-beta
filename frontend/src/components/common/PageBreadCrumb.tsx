import type { FC } from "react";
import { Link } from "react-router";

interface BreadcrumbProps {
  pageTitle: string;
  /**
   * "nested" – page lives under a parent group (Home > Page). Default.
   * "single" – top-level page with no hierarchy. No breadcrumb is rendered;
   *            the page title is the only page name shown, on all screen sizes.
   */
  variant?: "nested" | "single";
}

const PageBreadcrumb: FC<BreadcrumbProps> = ({ pageTitle, variant = "nested" }) => {
  const isSingle = variant === "single";

  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
      <h2
        className={`text-xl font-semibold text-gray-800 dark:text-white/90 ${
          isSingle ? "block" : "hidden sm:block"
        }`}
      >
        {pageTitle}
      </h2>

      {!isSingle && (
        <nav aria-label="Breadcrumb" className="ml-auto">
          <ol className="flex items-center gap-1.5">
            <li>
              <Link
                className="inline-flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400"
                to="/"
              >
                Home
                <svg
                  className="stroke-current"
                  width="17"
                  height="16"
                  viewBox="0 0 17 16"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  focusable="false"
                >
                  <path
                    d="M6.0765 12.667L10.2432 8.50033L6.0765 4.33366"
                    stroke=""
                    strokeWidth="1.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Link>
            </li>
            <li aria-current="page" className="text-sm text-gray-800 dark:text-white/90">
              {pageTitle}
            </li>
          </ol>
        </nav>
      )}
    </div>
  );
};

export default PageBreadcrumb;
