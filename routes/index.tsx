import { define } from "../utils.ts";
import { BrandMark } from "../components/BrandMark.tsx";

export default define.page(function Home() {
  return (
    <div className="app-shell landing-page">
      <main className="landing-shell">
        <header className="site-header landing-header">
          <BrandMark />
          <nav aria-label="Main navigation">
            <a className="landing-login" href="/login">Log in</a>
            <a className="landing-nav-cta" href="/signup">Get started</a>
          </nav>
        </header>
        <section className="landing-hero">
          <div className="landing-copy">
            <div className="eyebrow">YOUR WORK, CLEARLY ACCOUNTED FOR</div>
            <h1>Make every mile count.</h1>
            <p>
              Keep your delivery mileage, earnings, and vehicle records in one
              simple ledger—so you can focus on the road ahead.
            </p>
            <div className="landing-actions">
              <a className="landing-primary" href="/signup">
                Create your free account
              </a>
              <a className="landing-secondary" href="/login">
                I already have an account
              </a>
            </div>
            <p className="landing-note">
              Built for independent delivery drivers.
            </p>
          </div>
          <div className="landing-preview" aria-label="Example mileage summary">
            <div className="preview-topline">
              <span>YOUR DELIVERY LEDGER</span>
              <span className="preview-status">
                <i /> Up to date
              </span>
            </div>
            <div className="preview-title">This week</div>
            <div className="preview-stats">
              <div>
                <span>Miles tracked</span>
                <strong>
                  684 <small>mi</small>
                </strong>
              </div>
              <div>
                <span>Delivery blocks</span>
                <strong>12</strong>
              </div>
            </div>
            <div className="preview-divider" />
            <div className="preview-row">
              <span className="preview-icon">↗</span>
              <div>
                <strong>Every block, in one place</strong>
                <span>Keep a clear record of your work.</span>
              </div>
              <span className="preview-check">✓</span>
            </div>
            <div className="preview-row">
              <span className="preview-icon">⌁</span>
              <div>
                <strong>Mileage that adds up</strong>
                <span>See your totals at a glance.</span>
              </div>
              <span className="preview-check">✓</span>
            </div>
          </div>
        </section>
        <section className="landing-benefits" aria-label="FlexLedger benefits">
          <article>
            <span className="benefit-number">01</span>
            <div>
              <h2>Track each delivery block</h2>
              <p>Log dates, odometer readings, earnings, and route notes.</p>
            </div>
          </article>
          <article>
            <span className="benefit-number">02</span>
            <div>
              <h2>Know where you stand</h2>
              <p>Review your mileage and earnings from a single dashboard.</p>
            </div>
          </article>
          <article>
            <span className="benefit-number">03</span>
            <div>
              <h2>Keep your records together</h2>
              <p>Build a more complete picture of your vehicle and work.</p>
            </div>
          </article>
        </section>
        <footer className="landing-footer">
          <BrandMark />
          <span>Your miles. Your records. Your business.</span>
        </footer>
      </main>
    </div>
  );
});
