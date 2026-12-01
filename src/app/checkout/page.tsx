import { notFound } from "next/navigation";
import { PendingCheckout } from "@/components/checkout/PendingCheckout";

export default function CheckoutPage({ searchParams }: { searchParams: { wallet?: string | string[]; variant?: string } }) {
  const wallet = searchParams.wallet ?? "W201";
  if (wallet !== "W201" && wallet !== "W101") notFound();
  const variant = searchParams.variant === "varied" ? "varied" : "fixed";
  return <PendingCheckout key={wallet + variant} wallet={wallet} variant={variant} />;
}
