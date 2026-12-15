import { Head } from "fresh/runtime";
import { define } from "../utils.ts";
import { BrandMark } from "../components/BrandMark.tsx";
import { BottomNav } from "../components/BottomNav.tsx";
import UserNav from "../islands/UserNav.tsx";
import DashboardBlocks from "../islands/DashboardBlocks.tsx";
import DashboardSyncStatus from "../islands/DashboardSyncStatus.tsx";

export default define.page(function Dashboard() {
  return (
    <div class="app-shell dashboard-page">
      <Head>
        <title>FlexLedger | Delivery blocks</title>
      </Head>
      <main class="phone-page">
        <header class="site-header app-header">
          <BrandMark />
          <UserNav />
        </header>
        <section class="page-content dashboard-content">
          <div class="eyebrow">01 / DELIVERY BLOCKS</div>
          <div class="dashboard-title-row">
            <div>
              <h1>Your day, accounted for.</h1>
              <p class="muted">Your delivery blocks, stored in one place.</p>
            </div>
            <a class="section-action" href="/api/export?year=2026" download>
              Download tax CSV
            </a>
          </div>
          <DashboardSyncStatus />
          <DashboardBlocks />
        </section>
        <BottomNav active="home" />
      </main>
    </div>
  );
});
