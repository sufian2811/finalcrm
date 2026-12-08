"use client";

type HrOnboardingFormProps = {
  action: (formData: FormData) => void | Promise<void>;
  children: React.ReactNode;
  preventEnterSubmit?: boolean;
};

export function HrOnboardingForm({
  action,
  children,
  preventEnterSubmit = false,
}: HrOnboardingFormProps) {
  return (
    <form
      action={action}
      className="space-y-5"
      onKeyDown={(event) => {
        if (
          preventEnterSubmit &&
          event.key === "Enter" &&
          !(event.target instanceof HTMLTextAreaElement)
        ) {
          event.preventDefault();
        }
      }}
    >
      {children}
    </form>
  );
}
