import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { BrandMark } from "../../components/BrandMark.tsx";
import BlockForm from "../../islands/BlockForm.tsx";

export default define.page(function NewBlock() {
  return (
    <div class="app-shell auth-page">
      <Head>
        <title>Add delivery block | FlexLedger</title>
      </Head>
      <main class="phone-page">
        <header class="site-header auth-header">
          <BrandMark />
          <a class="active dashboard-link" href="/dashboard">Dashboard</a>
          <a class="logout-button" type="button">Sign Out</a>
        </header>
        <section class="auth-content login-card block-form-card">
          <a class="block-detail-back" href="/dashboard">
            ← Back to dashboard
          </a>
          <div class="eyebrow">NEW DELIVERY BLOCK</div>
          <h1>Log your delivery work.</h1>
          <p class="intro">
            Add the mileage and earnings for a completed block.
          </p>
          <BlockForm />
        </section>
      </main>
    </div>
  );
});
