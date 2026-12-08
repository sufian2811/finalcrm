import Image from "next/image";
import { BRAND_LOGO_PUBLIC_PATH, COMPANY_NAME } from "@/lib/brand/constants";

type BrandLogoProps = {
  className?: string;
  width?: number;
  height?: number;
  priority?: boolean;
};

export function BrandLogo({
  className = "h-10 w-auto",
  width = 220,
  height = 48,
  priority = false,
}: BrandLogoProps) {
  return (
    <Image
      src={BRAND_LOGO_PUBLIC_PATH}
      alt={COMPANY_NAME}
      width={width}
      height={height}
      className={className}
      style={{ width: "auto", height: "auto" }}
      priority={priority}
    />
  );
}
