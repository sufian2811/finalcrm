"use client";

import type { HrEmployeeFormTab } from "@/lib/hr/employee-onboarding";

type HrEmployeeStepIndicatorProps = {
  activeStep: HrEmployeeFormTab;
  employeeId?: string;
  hasSalary?: boolean;
};

const STEPS: Array<{ id: HrEmployeeFormTab; label: string }> = [
  { id: "details", label: "1. Employee Details" },
  { id: "salary", label: "2. Salary" },
  { id: "documents", label: "3. Documents" },
];

export function HrEmployeeStepIndicator({
  activeStep,
  employeeId,
  hasSalary,
}: HrEmployeeStepIndicatorProps) {
  function stepState(step: HrEmployeeFormTab) {
    if (step === activeStep) return "active";
    if (step === "details") return "complete";
    if (step === "salary" && employeeId) return activeStep === "documents" || hasSalary ? "complete" : "upcoming";
    if (step === "documents" && employeeId && hasSalary) return "upcoming";
    return "locked";
  }

  return (
    <div className="flex flex-wrap gap-2 border-b border-[#EAE7E2] pb-3">
      {STEPS.map((step) => {
        const state = stepState(step.id);
        return (
          <div
            key={step.id}
            className={`rounded-lg px-4 py-2.5 text-sm font-medium ${
              state === "active"
                ? "bg-[#2A6478] text-white"
                : state === "complete"
                  ? "bg-[#F4F1ED] text-[#1A1A1A]"
                  : "bg-[#FAF9F7] text-gray-400"
            }`}
          >
            {step.label}
          </div>
        );
      })}
    </div>
  );
}
