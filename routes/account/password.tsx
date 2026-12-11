import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { BrandMark } from "../../components/BrandMark.tsx";
import { BottomNav } from "../../components/BottomNav.tsx";
import UserNav from "../../islands/UserNav.tsx";
import AccountPassword from "../../islands/AccountPassword.tsx";

export default define.page(function AccountPasswordPage() {
  return (
    <div class="app-shell dashboard-page account-page">
      <Head>
        <title>FlexLedger | Change password</title>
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
          <div class="eyebrow">04 / ACCOUNT · SECURITY</div>
          <div class="dashboard-title-row">
            <div>
              <h1>Keep your account secure.</h1>
              <p class="muted">
                Choose a strong password that you don’t use for another account.
              </p>
            </div>
          </div>
          <AccountPassword />
        </section>
        <BottomNav active="account" />
      </main>
    </div>
  );
});
