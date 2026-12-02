import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { BrandMark } from "../../components/BrandMark.tsx";
import { BottomNav } from "../../components/BottomNav.tsx";
import UserNav from "../../islands/UserNav.tsx";
import BlockDetails from "../../islands/BlockDetails.tsx";

export default define.page(function BlockDetailsPage(ctx) {
  return (
    <div class="app-shell dashboard-page">
      <Head>
        <title>Block details | FlexLedger</title>
      </Head>
      <main class="phone-page">
        <header class="site-header app-header">
          <BrandMark />
          <UserNav />
        </header>
        <section class="page-content block-detail-content">
          <a class="block-detail-back" href="/dashboard">
            ← Back to dashboard
          </a>
          <div class="block-detail-heading">
            <div class="eyebrow">DELIVERY BLOCK</div>
            <h1>Block details</h1>
          </div>
          <BlockDetails id={ctx.params.id} />
        </section>
        <BottomNav active="home" />
      </main>
    </div>
  );
});
