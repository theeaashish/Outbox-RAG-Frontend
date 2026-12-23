import { DashboardHeader } from "@/app/(dashboard)/_components/dashboard-header";
import { NewProjectForm } from "@/app/(dashboard)/_components/new-project/new-project-form";
import {
  Folder,
  LibraryPage,
} from "@/app/(dashboard)/_components/projects/library-tools";
import { projectsPath } from "@/app/(dashboard)/_lib/project-path";

export default function NewProjectPage() {
  return (
    <>
      <DashboardHeader
        items={[
          { label: "Projects", href: projectsPath },
          { label: "New project", current: true },
        ]}
      />
      <LibraryPage>
        <div className="mx-auto max-w-xl @lg:mt-8">
          <div className="flex items-center gap-3">
            <Folder />
            <h1 className="text-[22px] font-medium tracking-tight text-neutral-900 dark:text-neutral-100">
              New project
            </h1>
          </div>
          <p className="mt-2 text-[13px] leading-relaxed text-neutral-500 dark:text-neutral-400">
            Give your PDFs and conversations a shared home. You can add files
            now or later.
          </p>
          <NewProjectForm />
        </div>
      </LibraryPage>
    </>
  );
}
