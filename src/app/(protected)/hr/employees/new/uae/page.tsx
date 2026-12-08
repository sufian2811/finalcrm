import { renderNewRegionEmployeePage } from "@/app/(protected)/hr/employees/new/new-region-employee-page";

type NewUaeEmployeePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewUaeEmployeePage({ searchParams }: NewUaeEmployeePageProps) {
  return renderNewRegionEmployeePage(
    { region: "uae", title: "UAE Employee Form" },
    searchParams,
  );
}
