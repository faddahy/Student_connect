import { FundraiserForm } from "@/components/fundraiser/FundraiserZone";

export const metadata = { title: "New fundraiser" };
export const dynamic = "force-dynamic";

export default function NewFundraiserPage() {
  return <FundraiserForm />;
}
