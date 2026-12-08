import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function NewEmployeePage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl tracking-tight text-[#1A1A1A]">Add Employee</h1>
        <p className="mt-1 text-sm text-gray-500">
          Select employee region to open the company onboarding form.
        </p>
      </div>

      <Card className="border-[#E0DDD9] bg-white">
        <CardHeader>
          <CardTitle>Choose Employee Type</CardTitle>
          <CardDescription>
            HR Employee Information &amp; Document Checklist — Real Estate Company
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Link
            href="/hr/employees/new/pakistan"
            className="rounded-xl border border-[#E0DDD9] bg-[#FAF9F7] p-6 transition hover:border-[#2A6478] hover:bg-[#FFF5F2]"
          >
            <p className="text-xl font-medium text-[#1A1A1A]">Pakistan Employee</p>
            <p className="mt-3 text-sm text-gray-600 leading-relaxed">
              CNIC, Pakistan banking, salary information, education, employment history,
              references, and Pakistan document checklist.
            </p>
          </Link>
          <Link
            href="/hr/employees/new/uae"
            className="rounded-xl border border-[#E0DDD9] bg-[#FAF9F7] p-6 transition hover:border-[#2A6478] hover:bg-[#FFF5F2]"
          >
            <p className="text-xl font-medium text-[#1A1A1A]">UAE Employee</p>
            <p className="mt-3 text-sm text-gray-600 leading-relaxed">
              Passport, Emirates ID, visa, RERA card, banking, insurance, and Dubai
              document checklist.
            </p>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
