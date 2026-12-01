import { CaseWorkspace } from "@/components/ops/CaseWorkspace";

export default function RiskOpsPage({ searchParams }: { searchParams: { checkout?: string } }) {
  const wallet = searchParams.checkout;
  return (
    <main className="mx-auto max-w-7xl p-4 md:p-8">
      <CaseWorkspace key={wallet} checkoutWallet={wallet === "W201" || wallet === "W101" ? wallet : undefined} />
    </main>
  );
}
