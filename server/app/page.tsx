import { Dashboard } from "@/components/Dashboard";

// The page is a static shell: every figure arrives in the browser from /api/stream and /api/history, so
// nothing here reads the time or the data during prerender.
export default function Page() {
  return <Dashboard />;
}
