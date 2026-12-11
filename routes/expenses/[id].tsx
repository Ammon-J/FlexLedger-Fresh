import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { BrandMark } from "../../components/BrandMark.tsx";
import { BottomNav } from "../../components/BottomNav.tsx";
import UserNav from "../../islands/UserNav.tsx";
import ExpenseDetails from "../../islands/ExpenseDetails.tsx";

export default define.page(function ExpenseDetailsPage(ctx) {
  return (
    <div class="app-shell dashboard-page">
      <Head>
        <title>Expense details | FlexLedger</title>
      </Head>
      <main class="phone-page">
        <header class="site-header app-header">
          <BrandMark />
          <UserNav />
        </header>
        <section class="page-content block-detail-content">
          <a class="block-detail-back" href="/expenses">
            ← Back to expenses
          </a>
          <div class="block-detail-heading">
            <div class="eyebrow">VEHICLE MAINTENANCE</div>
            <h1>Expense details</h1>
          </div>
          <ExpenseDetails id={ctx.params.id} />
        </section>
        <BottomNav active="expenses" />
      </main>
    </div>
  );
});
