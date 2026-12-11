import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { BrandMark } from "../../components/BrandMark.tsx";
import { BottomNav } from "../../components/BottomNav.tsx";
import UserNav from "../../islands/UserNav.tsx";
import AccountDelete from "../../islands/AccountDelete.tsx";

export default define.page(function AccountDeletePage() {
  return (
    <div class="app-shell dashboard-page account-page">
      <Head>
        <title>FlexLedger | Delete account</title>
      </Head>
      <main class="phone-page">
        <header class="site-header app-header">
          <BrandMark />
          <UserNav />
        </header>
        <section class="page-content dashboard-content account-content">
          <a class="account-back" href="/account">
            ‹ &nbsp; Profile &amp; settings
          </a>
          <div class="eyebrow">04 / ACCOUNT · PERMANENT DELETION</div>
          <AccountDelete />
        </section>
        <BottomNav active="account" />
      </main>
    </div>
  );
});
