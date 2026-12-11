import { Head } from "fresh/runtime";
import { define } from "../utils.ts";
import { BrandMark } from "../components/BrandMark.tsx";
import { BottomNav } from "../components/BottomNav.tsx";
import UserNav from "../islands/UserNav.tsx";
import DashboardExpenses from "../islands/DashboardExpenses.tsx";

export default define.page(function Expenses() {
  return (
    <div class="app-shell dashboard-page">
      <Head>
        <title>FlexLedger | Vehicle expenses</title>
      </Head>
      <main class="phone-page">
        <header class="site-header app-header">
          <BrandMark />
          <UserNav />
        </header>
        <section class="page-content dashboard-content">
          <div class="eyebrow">02 / VEHICLE EXPENSES</div>
          <div class="dashboard-title-row">
            <div>
              <h1>Keep your vehicle in good shape.</h1>
              <p class="muted">
                Every maintenance expense, stored in one place.
              </p>
            </div>
            <span class="sync-dot" aria-label="Ready">i</span>
          </div>
          <DashboardExpenses />
        </section>
        <BottomNav active="expenses" />
      </main>
    </div>
  );
});
