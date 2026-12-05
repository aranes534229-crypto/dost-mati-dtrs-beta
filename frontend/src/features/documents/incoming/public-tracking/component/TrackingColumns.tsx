import type { ReactNode } from "react";

interface Props {
  /** Left column on desktop (document, details). Comes first on mobile. */
  main: ReactNode;
  /** Right column on desktop (messages, updates). Stacks below `main` on mobile. */
  aside: ReactNode;
}

/** Single column on mobile, 7/5 split on desktop so wide screens are actually used. */
export default function TrackingColumns({ main, aside }: Props) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-7">{main}</div>
      <div className="space-y-4 lg:col-span-5">{aside}</div>
    </div>
  );
}
