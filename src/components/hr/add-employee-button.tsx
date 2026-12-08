"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";

type AddEmployeeButtonProps = {
  className?: string;
};

export function AddEmployeeButton({ className }: AddEmployeeButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className={`rounded-lg bg-[#2A6478] hover:bg-[#1E4F63] text-white ${className ?? ""}`}
      >
        Add Employee
      </Button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E0DDD9] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-xl font-medium text-[#1A1A1A]">Add Employee</h3>
                <p className="mt-1 text-sm text-gray-500">
                  Choose employee region to open the correct onboarding form.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md px-2 py-1 text-sm text-gray-500 hover:bg-[#F4F1ED]"
              >
                ✕
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Link
                href="/hr/employees/new/pakistan"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-[#E0DDD9] bg-[#FAF9F7] p-5 text-left transition hover:border-[#2A6478] hover:bg-[#FFF5F2]"
              >
                <p className="text-lg font-medium text-[#1A1A1A]">Pakistan Employee</p>
                <p className="mt-2 text-sm text-gray-500">
                  CNIC, Pakistan banking, salary, and local document checklist.
                </p>
              </Link>
              <Link
                href="/hr/employees/new/uae"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-[#E0DDD9] bg-[#FAF9F7] p-5 text-left transition hover:border-[#2A6478] hover:bg-[#FFF5F2]"
              >
                <p className="text-lg font-medium text-[#1A1A1A]">UAE Employee</p>
                <p className="mt-2 text-sm text-gray-500">
                  Passport, Emirates ID, visa, RERA, and Dubai document checklist.
                </p>
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
