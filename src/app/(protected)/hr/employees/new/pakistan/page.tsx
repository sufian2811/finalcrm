import { renderNewRegionEmployeePage } from "@/app/(protected)/hr/employees/new/new-region-employee-page";

type NewPakistanEmployeePageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewPakistanEmployeePage({ searchParams }: NewPakistanEmployeePageProps) {
  return renderNewRegionEmployeePage(
    { region: "pakistan", title: "Pakistan Employee Form" },
    searchParams,
  );
}
