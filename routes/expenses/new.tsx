import { Head } from "fresh/runtime";
import { define } from "../../utils.ts";
import { BrandMark } from "../../components/BrandMark.tsx";
import ExpenseForm from "../../islands/ExpenseForm.tsx";

export default define.page(function NewExpense() {
  return (
    <div class="app-shell auth-page">
      <Head>
        <title>Log vehicle expense | FlexLedger</title>
      </Head>
      <main class="phone-page">
        <header class="site-header auth-header">
          <BrandMark />
          <span class="step-label">VEHICLE EXPENSE</span>
        </header>
        <section class="auth-content login-card block-form-card expense-form-card">
          <a class="block-detail-back" href="/expenses">
            ← Back to maintenance logs
          </a>
          <div class="eyebrow">NEW MAINTENANCE LOG</div>
          <h1>Log a vehicle expense.</h1>
          <p class="intro">
            Record what was replaced or repaired and what it cost.
          </p>
          <ExpenseForm />
        </section>
      </main>
    </div>
  );
});
