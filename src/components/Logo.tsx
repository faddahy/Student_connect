import { APP_NAME } from "@/lib/config";

export function Logo({ small = false }: { small?: boolean }) {
  return (
    <span className="inline-flex items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/luckey-wordmark.png"
        alt={APP_NAME}
        className={small ? "h-8 w-auto" : "h-11 w-auto"}
      />
    </span>
  );
}
