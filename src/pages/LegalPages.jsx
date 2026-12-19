import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Logo } from '../ui/primitives';
import { SiteFooter } from './SiteFooter';
import { SITE } from '../config/site';

function LegalLayout({ title, children }) {
  useEffect(() => {
    document.title = `${title} · ${SITE.name}`;
    window.scrollTo(0, 0);
    return () => {
      document.title = SITE.name;
    };
  }, [title]);

  return (
    <div className="legal">
      <header className="lnav">
        <div className="container lnav__inner">
          <Link to="/" aria-label="Memora home">
            <Logo />
          </Link>
          <div className="lnav__actions">
            <Link to="/" className="btn btn--ghost btn--sm">
              <ArrowLeft size={16} strokeWidth={1.5} />
              Home
            </Link>
          </div>
        </div>
      </header>
      <main className="container legal__main">
        <article className="legal__doc">
          <h1>{title}</h1>
          <p className="legal__meta mono">Last updated {SITE.legalUpdated}</p>
          {children}
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

const mail = <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>;

export function PrivacyPage() {
  return (
    <LegalLayout title="Privacy Policy">
      <p>
        This policy explains what personal data {SITE.name} collects, why, and what you can do about it. {SITE.name} is
        operated by {SITE.operator} (“we”, “us”), based in {SITE.country}. For anything about your data, write to {mail}.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Account data.</strong> Your email address and a hashed password, or your Google account email and
          name if you sign in with Google.
        </li>
        <li>
          <strong>Your content.</strong> The notes, folders and settings you create, and the share links you turn on.
        </li>
        <li>
          <strong>Technical data.</strong> Our hosting and database providers keep short-lived server logs (such as IP
          address, browser type and time of request) to run the service and protect it from abuse.
        </li>
        <li>
          <strong>Data on your device.</strong> We store your session and a few interface preferences (such as theme)
          in your browser’s local storage. We do not use advertising or tracking cookies, and we do not run analytics.
        </li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To provide the service you signed up for: storing, syncing and showing your notes (performance of a contract).</li>
        <li>To keep accounts secure and prevent abuse (legitimate interest).</li>
        <li>To send emails you need, such as account confirmation and password reset (performance of a contract).</li>
      </ul>
      <p>We do not sell your data, use it for advertising, or use your notes to train machine-learning models.</p>

      <h2>Who can see your notes</h2>
      <p>
        Your notes are private to your account. Database rules restrict every read and write to the note’s owner. Data
        is encrypted in transit (TLS) and at rest by our database provider. Notes are not end-to-end encrypted, which
        means our infrastructure providers and administrators could technically access stored data; we only do so when
        needed to operate the service, fix a problem you report, or comply with the law.
      </p>
      <p>
        When you turn on sharing for a note, anyone who has its link can read that note until you turn sharing off.
      </p>

      <h2>Service providers</h2>
      <p>We use these providers to run {SITE.name}. They process data only on our instructions:</p>
      <ul>
        {SITE.processors.map((p) => (
          <li key={p.name}>
            <strong>{p.name}</strong>: {p.purpose}.
          </li>
        ))}
      </ul>
      <p>
        Some providers may process data outside your country. Where required, transfers rely on safeguards such as the
        European Commission’s Standard Contractual Clauses.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep your data while your account exists. Notes you move to the trash stay there until you delete them
        forever. When you delete your account, your notes, folders and share links are deleted. Backups held by our
        database provider roll over and are erased within their retention period.
      </p>

      <h2>Your rights</h2>
      <p>
        Depending on where you live (for example under the GDPR in the EU and UK, or Moroccan law 09-08), you can ask to
        access, correct, export or delete your data, object to or restrict certain processing, and complain to your data
        protection authority. You can export every note yourself from the app, and delete notes or your whole account
        at any time. For anything else, email {mail}; we answer within 30 days.
      </p>

      <h2>Children</h2>
      <p>{SITE.name} is not meant for children under 16, and we do not knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>
        If we change this policy in a meaningful way, we will update the date above and tell signed-in users in the app
        before the change takes effect.
      </p>
    </LegalLayout>
  );
}

export function TermsPage() {
  return (
    <LegalLayout title="Terms of Service">
      <p>
        These terms are an agreement between you and {SITE.operator}, who operates {SITE.name}. By creating an account
        or using {SITE.name} you accept them. If you do not agree, please do not use the service.
      </p>

      <h2>Your account</h2>
      <p>
        You must be at least 16 years old. Keep your password safe; you are responsible for what happens under your
        account. Tell us at {mail} if you think someone else has access to it.
      </p>

      <h2>Your content</h2>
      <p>
        You own the notes you write. You give us only the permission we need to store, process and display them so the
        service works, including showing a note to people you share its link with. You can export or delete your
        content at any time.
      </p>

      <h2>Acceptable use</h2>
      <p>Do not use {SITE.name} to:</p>
      <ul>
        <li>break the law or infringe anyone else’s rights, including copyright and privacy;</li>
        <li>share content that is abusive, hateful, sexually exploits minors, or promotes violence;</li>
        <li>distribute malware, phishing or spam, including through share links;</li>
        <li>attack, overload, scrape or reverse engineer the service, or get around its limits or security.</li>
      </ul>
      <p>
        We may disable share links or suspend accounts that break these rules. Where reasonable we will tell you first
        and give you a chance to export your notes.
      </p>

      <h2>The service</h2>
      <p>
        {SITE.name} is provided free of charge, “as is” and “as available”. We work to keep it reliable and your data
        safe, but we cannot promise it will be uninterrupted or error free. Keep your own copies of anything important;
        export is built in for this reason. We may change or discontinue features. If we ever shut the service down, we
        will give at least 30 days’ notice so you can export your notes.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent the law allows, we are not liable for indirect or consequential losses, or for loss of data,
        arising from your use of the service. Nothing in these terms limits liability that cannot be limited by law, or
        your rights as a consumer.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can stop using {SITE.name} and delete your account at any time. We may end these terms if you seriously or
        repeatedly break them.
      </p>

      <h2>Changes and contact</h2>
      <p>
        If we change these terms in a meaningful way we will update the date above and tell signed-in users before the
        change applies. These terms are governed by the laws of {SITE.country}, without depriving you of protections
        your local consumer law gives you. Questions: {mail}. See also the <Link to="/privacy">Privacy Policy</Link>.
      </p>
    </LegalLayout>
  );
}
