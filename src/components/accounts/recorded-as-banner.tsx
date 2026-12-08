type RecordedAsBannerProps = {
  displayName: string;
};

export function RecordedAsBanner({ displayName }: RecordedAsBannerProps) {
  return (
    <div className="rounded-xl border border-[#D9EAF7] bg-[#F4FAFD] px-4 py-3 text-sm text-[#1A1A1A]">
      Entries you add here will be recorded as{" "}
      <span className="font-semibold text-[#2A6478]">Created by {displayName}</span>.
    </div>
  );
}
