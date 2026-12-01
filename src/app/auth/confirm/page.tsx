import { ConfirmReset } from "./ConfirmReset";

export const metadata = { title: "Reset link" };
export const dynamic = "force-dynamic";

export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string; token_hash?: string; type?: string; next?: string; error?: string; error_code?: string; error_description?: string }>;
}) {
  const params = await searchParams;
  return (
    <ConfirmReset
      code={params.code || ""}
      tokenHash={params.token_hash || ""}
      type={params.type || "recovery"}
      next={params.next || "/reset-password"}
      errorCode={params.error_code || params.error || ""}
      errorDescription={params.error_description || ""}
    />
  );
}
