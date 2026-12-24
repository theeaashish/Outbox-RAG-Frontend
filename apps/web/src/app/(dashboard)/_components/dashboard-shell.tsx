"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cx, useMediaQuery } from "@repo/ui";
import { DashboardSidebar } from "./sidebar/dashboard-sidebar";

import { panelSurfaceClassName } from "./panel";
import { useEscapeKey } from "@/app/(dashboard)/_hooks/use-escape-key";
import { useBodyScrollLock } from "@/app/(dashboard)/_hooks/use-body-scroll-lock";
import { useFocusTrap } from "@/app/(dashboard)/_hooks/use-focus-trap";

export interface DashboardShellProps {
  children: ReactNode;
}

interface DashboardShellContextValue {
  openMobileSidebar: () => void;
}

const DashboardShellContext = createContext<DashboardShellContextValue | null>(
  null
);

export function useDashboardShell() {
  return useContext(DashboardShellContext);
}

export function DashboardShell({ children }: DashboardShellProps) {
  const desktop = useMediaQuery("(min-width: 768px)");
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  if (desktop && mobileSidebarOpen) setMobileSidebarOpen(false);
  const openMobileSidebar = useCallback(() => setMobileSidebarOpen(true), []);
  const closeMobileSidebar = useCallback(() => setMobileSidebarOpen(false), []);
  const contextValue = useMemo(
    () => ({ openMobileSidebar }),
    [openMobileSidebar]
  );

  return (
    <DashboardShellContext.Provider value={contextValue}>
      <div className="dashboard-surface flex h-dvh w-full overflow-hidden bg-[#f5f5f4] text-neutral-900 dark:bg-[#0a0a0a] dark:text-neutral-100 md:gap-2 md:p-2">
        {/* Desktop compact sidebar */}
        {desktop && (
          <div className="hidden h-full md:flex">
            <DashboardSidebar />
          </div>
        )}

        <MobileSidebarDrawer
          open={mobileSidebarOpen}
          onClose={closeMobileSidebar}
        />

        {/* Main workspace container (concentric 14px radius + matching hairline) */}
        <main
          className={cx(
            "flex min-w-0 flex-1 flex-col overflow-hidden max-md:rounded-none max-md:border-0",
            panelSurfaceClassName
          )}
        >
          {children}
        </main>
      </div>
    </DashboardShellContext.Provider>
  );
}

function MobileSidebarDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const drawerRef = useRef<HTMLDivElement>(null);
  useEscapeKey(open, onClose);
  useBodyScrollLock(open);
  useFocusTrap(open, drawerRef);

  if (!open) return null;

  return (
    <div
      ref={drawerRef}
      className="fixed inset-0 z-50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation sidebar"
      tabIndex={-1}
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden
      />
      <div className="relative z-10 h-full w-full max-w-70 p-3">
        <DashboardSidebar mobile onClose={onClose} />
      </div>
    </div>
  );
}
