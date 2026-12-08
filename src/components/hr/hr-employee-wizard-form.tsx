"use client";

import { useState } from "react";
import { AdminFormSubmitButton } from "@/components/admin/admin-form-submit-button";

export type HrEmployeeWizardStep = "details" | "salary" | "documents";

const STEPS: HrEmployeeWizardStep[] = ["details", "salary", "documents"];

const STEP_LABELS: Record<HrEmployeeWizardStep, string> = {
  details: "Employee Details",
  salary: "Salary",
  documents: "Upload Documents",
};

type HrEmployeeWizardFormProps = {
  action: (formData: FormData) => void | Promise<void>;
  saveLabel: string;
  details: React.ReactNode;
  salary: React.ReactNode;
  documents: React.ReactNode;
};

function validateContainer(container: Element | null): boolean {
  if (!container) {
    return true;
  }

  const fields = container.querySelectorAll("input, select, textarea");
  for (const field of fields) {
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLSelectElement ||
      field instanceof HTMLTextAreaElement
    ) {
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
  }

  return true;
}

function validateSalaryStep(form: HTMLFormElement): string | null {
  const basicSalary = form.elements.namedItem("basic_salary");
  const dueDate = form.elements.namedItem("salary_due_date");

  const basicValue =
    basicSalary instanceof HTMLInputElement ? Number(basicSalary.value) : 0;
  const dueDateValue =
    dueDate instanceof HTMLInputElement ? dueDate.value.trim() : "";

  if (!basicValue || basicValue <= 0) {
    return "Basic salary is required. Enter an amount greater than zero.";
  }

  if (!dueDateValue) {
    return "First salary due date is required.";
  }

  return null;
}

function validateDocumentsStep(form: HTMLFormElement): string | null {
  const offerLetter = form.elements.namedItem("offer_letter");
  if (!(offerLetter instanceof HTMLInputElement) || !offerLetter.files?.length) {
    return "Offer letter upload is required.";
  }

  return null;
}

export function HrEmployeeWizardForm({
  action,
  saveLabel,
  details,
  salary,
  documents,
}: HrEmployeeWizardFormProps) {
  const [step, setStep] = useState<HrEmployeeWizardStep>("details");
  const [stepError, setStepError] = useState<string | null>(null);

  function validateStep(form: HTMLFormElement, targetStep: HrEmployeeWizardStep): boolean {
    setStepError(null);

    if (targetStep === "details") {
      const container = form.querySelector('[data-hr-step="details"]');
      return validateContainer(container);
    }

    if (targetStep === "salary") {
      const message = validateSalaryStep(form);
      if (message) {
        setStepError(message);
        return false;
      }
      return true;
    }

    const message = validateDocumentsStep(form);
    if (message) {
      setStepError(message);
      return false;
    }

    return true;
  }

  function handleContinue(form: HTMLFormElement) {
    if (!validateStep(form, step)) {
      return;
    }

    const currentIndex = STEPS.indexOf(step);
    if (currentIndex < STEPS.length - 1) {
      setStep(STEPS[currentIndex + 1]);
      setStepError(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleBack() {
    const currentIndex = STEPS.indexOf(step);
    if (currentIndex > 0) {
      setStep(STEPS[currentIndex - 1]);
      setStepError(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;

    for (const wizardStep of STEPS) {
      if (!validateStep(form, wizardStep)) {
        event.preventDefault();
        setStep(wizardStep);
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
    }

    setStepError(null);
  }

  const stepIndex = STEPS.indexOf(step);

  return (
    <form
      action={action}
      encType="multipart/form-data"
      className="space-y-5"
      onSubmit={handleSubmit}
    >
      <div className="flex flex-wrap gap-2 border-b border-[#EAE7E2] pb-1">
        {STEPS.map((wizardStep, index) => (
          <button
            key={wizardStep}
            type="button"
            onClick={() => {
              if (index <= stepIndex) {
                setStep(wizardStep);
                setStepError(null);
              }
            }}
            className={`rounded-t-lg px-4 py-2.5 text-sm font-medium transition ${
              step === wizardStep
                ? "bg-[#2A6478] text-white"
                : index <= stepIndex
                  ? "text-[#1A1A1A] hover:bg-[#F4F1ED]"
                  : "cursor-not-allowed text-gray-400"
            }`}
          >
            {index + 1}. {STEP_LABELS[wizardStep]}
          </button>
        ))}
      </div>

      <div className={step === "details" ? "space-y-5" : "hidden"} data-hr-step="details">
        {details}
      </div>
      <div className={step === "salary" ? "space-y-5" : "hidden"} data-hr-step="salary">
        {salary}
      </div>
      <div className={step === "documents" ? "space-y-5" : "hidden"} data-hr-step="documents">
        {documents}
      </div>

      {stepError && <p className="text-sm text-red-600">{stepError}</p>}

      <div className="flex flex-col gap-3 border-t border-[#EAE7E2] pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-gray-500">
          Step {stepIndex + 1} of {STEPS.length}. Complete this section, then save and continue to
          the next step.
        </p>
        <div className="flex flex-wrap gap-2">
          {stepIndex > 0 && (
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-[#E0DDD9] px-6 text-sm text-[#1A1A1A] hover:bg-[#F4F1ED]"
            >
              Back
            </button>
          )}
          {step !== "documents" ? (
            <button
              type="button"
              onClick={(event) => handleContinue(event.currentTarget.form as HTMLFormElement)}
              className="inline-flex h-11 items-center justify-center rounded-lg bg-[#2A6478] px-8 text-sm text-white hover:bg-[#1E4F63]"
            >
              Save &amp; Continue
            </button>
          ) : (
            <AdminFormSubmitButton
              idleText={saveLabel}
              pendingText="Saving..."
              className="h-11 rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-sm px-8"
            />
          )}
        </div>
      </div>
    </form>
  );
}
