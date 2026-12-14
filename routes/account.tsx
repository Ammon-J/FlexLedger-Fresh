import { Head } from "fresh/runtime";
import { define } from "../utils.ts";
import { BrandMark } from "../components/BrandMark.tsx";
import { BottomNav } from "../components/BottomNav.tsx";
import UserNav from "../islands/UserNav.tsx";
import AccountProfile from "../islands/AccountProfile.tsx";

export default define.page(function Account() {
  return (
    <div class="app-shell dashboard-page account-page">
      <Head>
        <title>FlexLedger | Profile &amp; settings</title>
      </Head>
      <main class="phone-page">
        <header class="site-header app-header">
          <BrandMark />
          <UserNav />
        </header>
        <section class="page-content dashboard-content account-content">
          <a class="account-back" href="/dashboard">‹ &nbsp; Dashboard</a>
          <div class="eyebrow">04 / ACCOUNT</div>
          <div class="dashboard-title-row">
            <div>
              <h1>Profile &amp; settings</h1>
              <p class="muted">Manage your account and vehicle details.</p>
            </div>
          </div>
          <AccountProfile />
        </section>
        <BottomNav active="account" />
      </main>
    </div>
  );
});
