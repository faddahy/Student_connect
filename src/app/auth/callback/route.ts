import { NextResponse, type NextRequest } from "next/server";

/**
 * Recovery and confirmation links land here.
 * The token is not exchanged on GET. Email apps prefetch GET requests and that
 * was marking a brand-new link as expired. The confirm page waits for a button.
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const dest = new URL("/auth/confirm", url.origin);
  url.searchParams.forEach((value, key) => {
    dest.searchParams.set(key, value);
  });
  return NextResponse.redirect(dest);
}
