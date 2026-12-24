/**
 * NP Sprout — Website Builder Section Templates
 * Stage Only
 * Templates use sprout-* classes only
 */

// Landing-page mode for the builder engine
window.bdType = 1;

window.SPROUT_SECTIONS = {

  /* ─── HERO ─────────────────────────────────────────────────────────── */
  hero: {
    label: 'Hero Banner',
    icon: 'fa-star',
    category: 'Layout',
    html: `
<div class="sprout-section" data-title="Section" style="background:#f0faf6;padding:60px 0;">
  <div class="sprout-row" data-title="Row" style="max-width:960px;margin:0 auto;display:flex;align-items:center;gap:40px;">
    <div class="sprout-column" style="flex:1;">
      <div class="sprout-element sprout-mainheading" data-title="Heading">
        <h1 style="font-size:2.5rem;font-weight:800;color:#1a4d3e;line-height:1.2;">Your Practice.<br>Amplified.</h1>
      </div>
      <div class="sprout-element sprout-subheading" data-title="Subheading">
        <h3 style="font-size:1.1rem;color:#4a7c6b;font-weight:400;margin:16px 0 28px;">Smart marketing tools built for Nurse Practitioners. Grow your telehealth practice with confidence.</h3>
      </div>
      <div class="sprout-element sprout-button" data-title="Button">
        <a href="#" style="display:inline-block;background:#2DB87A;color:#fff;padding:14px 32px;border-radius:8px;font-weight:700;text-decoration:none;font-size:1rem;">Get Started Free</a>
      </div>
    </div>
  </div>
</div>`
  },

  /* ─── FEATURES / THREE COLUMNS ──────────────────────────────────────── */
  features: {
    label: 'Feature Cards',
    icon: 'fa-th-large',
    category: 'Layout',
    html: `
<div class="sprout-section" data-title="Section" style="background:#fff;padding:60px 0;">
  <div class="sprout-row" data-title="Row" style="max-width:960px;margin:0 auto;text-align:center;">
    <div class="sprout-element sprout-mainheading" data-title="Heading">
      <h2 style="font-size:2rem;font-weight:700;color:#1a4d3e;">Everything You Need to Grow</h2>
    </div>
    <div class="sprout-element sprout-subheading" data-title="Subheading">
      <p style="color:#6b8c7f;font-size:1rem;margin-bottom:40px;">One platform. Unlimited potential for your NP practice.</p>
    </div>
  </div>
  <div class="sprout-row sprout-cols-3" data-title="Row" style="max-width:960px;margin:0 auto;display:flex;gap:24px;">
    <div class="sprout-column" style="flex:1;background:#f0faf6;border-radius:12px;padding:28px;text-align:center;">
      <div class="sprout-element sprout-heading" data-title="Heading">
        <h4 style="font-size:1.1rem;font-weight:700;color:#1a4d3e;margin-bottom:10px;">📋 Smart Templates</h4>
      </div>
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <p style="color:#4a7c6b;font-size:0.95rem;">Launch a beautiful, professional website in minutes using NP-specific templates.</p>
      </div>
    </div>
    <div class="sprout-column" style="flex:1;background:#f0faf6;border-radius:12px;padding:28px;text-align:center;">
      <div class="sprout-element sprout-heading" data-title="Heading">
        <h4 style="font-size:1.1rem;font-weight:700;color:#1a4d3e;margin-bottom:10px;">📣 Marketing Suite</h4>
      </div>
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <p style="color:#4a7c6b;font-size:0.95rem;">Email campaigns, social scheduling, and lead capture — all in one place.</p>
      </div>
    </div>
    <div class="sprout-column" style="flex:1;background:#f0faf6;border-radius:12px;padding:28px;text-align:center;">
      <div class="sprout-element sprout-heading" data-title="Heading">
        <h4 style="font-size:1.1rem;font-weight:700;color:#1a4d3e;margin-bottom:10px;">📈 Growth Analytics</h4>
      </div>
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <p style="color:#4a7c6b;font-size:0.95rem;">See what's working. Track leads, visitors, and conversions from your dashboard.</p>
      </div>
    </div>
  </div>
</div>`
  },

  /* ─── CALL TO ACTION ────────────────────────────────────────────────── */
  cta: {
    label: 'Call to Action',
    icon: 'fa-bullhorn',
    category: 'Conversion',
    html: `
<div class="sprout-section" data-title="Section" style="background:linear-gradient(135deg,#2DB87A,#1a9e65);padding:70px 20px;text-align:center;">
  <div class="sprout-row" data-title="Row" style="max-width:700px;margin:0 auto;">
    <div class="sprout-element sprout-mainheading" data-title="Heading">
      <h2 style="font-size:2.2rem;font-weight:800;color:#fff;">Ready to Amplify Your Practice?</h2>
    </div>
    <div class="sprout-element sprout-subheading" data-title="Subheading">
      <p style="color:rgba(255,255,255,0.88);font-size:1.1rem;margin:16px 0 32px;">Join hundreds of NPs growing their practices with Sprout. Start free — no credit card required.</p>
    </div>
    <div class="sprout-element sprout-button" data-title="Button">
      <a href="#" style="display:inline-block;background:#fff;color:#1a9e65;padding:16px 40px;border-radius:8px;font-weight:800;text-decoration:none;font-size:1rem;margin-right:12px;">Start Free Trial</a>
      <a href="#" style="display:inline-block;background:transparent;color:#fff;padding:16px 32px;border-radius:8px;font-weight:600;text-decoration:none;font-size:1rem;border:2px solid rgba(255,255,255,0.6);">See How It Works</a>
    </div>
  </div>
</div>`
  },

  /* ─── TEXT BLOCK ─────────────────────────────────────────────────────── */
  text: {
    label: 'Text Block',
    icon: 'fa-align-left',
    category: 'Content',
    html: `
<div class="sprout-section" data-title="Section" style="background:#fff;padding:60px 20px;">
  <div class="sprout-row" data-title="Row" style="max-width:720px;margin:0 auto;">
    <div class="sprout-element sprout-heading" data-title="Heading">
      <h2 style="font-size:1.8rem;font-weight:700;color:#1a4d3e;margin-bottom:16px;">Section Heading</h2>
    </div>
    <div class="sprout-element sprout-paragraph" data-title="Text">
      <p style="color:#4a7c6b;font-size:1rem;line-height:1.8;">Add your content here. Explain your services, share your story, or describe what makes your practice unique. This block supports rich text formatting — bold, links, lists, and more.</p>
    </div>
  </div>
</div>`
  },

  /* ─── IMAGE + TEXT (TWO COL) ─────────────────────────────────────────── */
  imageText: {
    label: 'Image + Text',
    icon: 'fa-columns',
    category: 'Content',
    html: `
<div class="sprout-section" data-title="Section" style="background:#f9fffe;padding:60px 20px;">
  <div class="sprout-row" data-title="Row" style="max-width:960px;margin:0 auto;display:flex;align-items:center;gap:48px;">
    <div class="sprout-column" style="flex:1;">
      <div class="sprout-element sprout-image" data-title="Image">
        <img src="data:image/png;base64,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" alt="Practice image" style="width:100%;border-radius:12px;" />
      </div>
    </div>
    <div class="sprout-column" style="flex:1;">
      <div class="sprout-element sprout-heading" data-title="Heading">
        <h2 style="font-size:1.8rem;font-weight:700;color:#1a4d3e;margin-bottom:14px;">Built for NPs, By NPs</h2>
      </div>
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <p style="color:#4a7c6b;line-height:1.8;margin-bottom:24px;">We understand the unique challenges of running a nurse practitioner practice. Sprout is designed specifically for the NP workflow — from intake to follow-up and everything in between.</p>
      </div>
      <div class="sprout-element sprout-button" data-title="Button">
        <a href="#" style="display:inline-block;background:#2DB87A;color:#fff;padding:12px 28px;border-radius:8px;font-weight:700;text-decoration:none;">Learn More</a>
      </div>
    </div>
  </div>
</div>`
  },

  /* ─── TESTIMONIAL ────────────────────────────────────────────────────── */
  testimonial: {
    label: 'Testimonial',
    icon: 'fa-quote-left',
    category: 'Social Proof',
    html: `
<div class="sprout-section" data-title="Section" style="background:#f0faf6;padding:60px 20px;text-align:center;">
  <div class="sprout-row" data-title="Row" style="max-width:720px;margin:0 auto;">
    <div class="sprout-element sprout-paragraph" data-title="Text">
      <blockquote style="font-size:1.3rem;font-style:italic;color:#1a4d3e;line-height:1.7;margin:0 0 24px;">"NP Sprout helped me launch my telehealth practice website in a single afternoon. The templates are gorgeous and the marketing tools actually work."</blockquote>
    </div>
    <div class="sprout-element sprout-subheading" data-title="Subheading">
      <p style="font-weight:700;color:#2DB87A;font-size:1rem;">— Sarah M., FNP-BC · Austin, TX</p>
    </div>
  </div>
</div>`
  },

  /* ─── PRICING CARD ───────────────────────────────────────────────────── */
  pricing: {
    label: 'Pricing Card',
    icon: 'fa-tag',
    category: 'Conversion',
    html: `
<div class="sprout-section" data-title="Section" style="background:#fff;padding:60px 20px;text-align:center;">
  <div class="sprout-row" data-title="Row" style="max-width:960px;margin:0 auto;">
    <div class="sprout-element sprout-mainheading" data-title="Heading">
      <h2 style="font-size:2rem;font-weight:700;color:#1a4d3e;margin-bottom:8px;">Simple, Transparent Pricing</h2>
    </div>
    <div class="sprout-element sprout-subheading" data-title="Subheading">
      <p style="color:#6b8c7f;margin-bottom:40px;">No hidden fees. Cancel anytime.</p>
    </div>
  </div>
  <div class="sprout-row sprout-cols-3" data-title="Row" style="max-width:960px;margin:0 auto;display:flex;gap:24px;justify-content:center;">
    <div class="sprout-column" style="flex:1;border:2px solid #e0f2ea;border-radius:16px;padding:32px 24px;max-width:300px;">
      <div class="sprout-element sprout-heading" data-title="Heading">
        <h3 style="font-size:1rem;font-weight:600;color:#2DB87A;text-transform:uppercase;letter-spacing:1px;">Starter</h3>
        <div style="font-size:2.5rem;font-weight:800;color:#1a4d3e;margin:12px 0;">$49<span style="font-size:1rem;font-weight:400;color:#6b8c7f;">/mo</span></div>
      </div>
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <ul style="list-style:none;padding:0;color:#4a7c6b;font-size:0.9rem;line-height:2;">
          <li>✓ 1 Website</li><li>✓ 500 Contacts</li><li>✓ Email Campaigns</li><li>✓ Analytics</li>
        </ul>
      </div>
      <div class="sprout-element sprout-button" data-title="Button">
        <a href="#" style="display:block;background:#2DB87A;color:#fff;padding:12px;border-radius:8px;font-weight:700;text-decoration:none;margin-top:16px;">Get Started</a>
      </div>
    </div>
    <div class="sprout-column" style="flex:1;border:2px solid #2DB87A;border-radius:16px;padding:32px 24px;max-width:300px;background:#f0faf6;position:relative;">
      <div style="position:absolute;top:-12px;left:50%;transform:translateX(-50%);background:#2DB87A;color:#fff;font-size:0.75rem;font-weight:700;padding:4px 14px;border-radius:20px;white-space:nowrap;">MOST POPULAR</div>
      <div class="sprout-element sprout-heading" data-title="Heading">
        <h3 style="font-size:1rem;font-weight:600;color:#2DB87A;text-transform:uppercase;letter-spacing:1px;">Growth</h3>
        <div style="font-size:2.5rem;font-weight:800;color:#1a4d3e;margin:12px 0;">$99<span style="font-size:1rem;font-weight:400;color:#6b8c7f;">/mo</span></div>
      </div>
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <ul style="list-style:none;padding:0;color:#4a7c6b;font-size:0.9rem;line-height:2;">
          <li>✓ 3 Websites</li><li>✓ 2,000 Contacts</li><li>✓ Email + SMS</li><li>✓ Advanced Analytics</li><li>✓ Priority Support</li>
        </ul>
      </div>
      <div class="sprout-element sprout-button" data-title="Button">
        <a href="#" style="display:block;background:#2DB87A;color:#fff;padding:12px;border-radius:8px;font-weight:700;text-decoration:none;margin-top:16px;">Get Started</a>
      </div>
    </div>
  </div>
</div>`
  },

  /* ─── CONTACT / FORM ─────────────────────────────────────────────────── */
  contact: {
    label: 'Contact Form',
    icon: 'fa-envelope',
    category: 'Conversion',
    html: `
<div class="sprout-section" data-title="Section" style="background:#fff;padding:60px 20px;">
  <div class="sprout-row" data-title="Row" style="max-width:600px;margin:0 auto;text-align:center;">
    <div class="sprout-element sprout-mainheading" data-title="Heading">
      <h2 style="font-size:1.8rem;font-weight:700;color:#1a4d3e;margin-bottom:8px;">Get in Touch</h2>
    </div>
    <div class="sprout-element sprout-subheading" data-title="Subheading">
      <p style="color:#6b8c7f;margin-bottom:32px;">We typically respond within 1 business day.</p>
    </div>
    <div class="sprout-element sprout-form" data-title="Form" style="text-align:left;">
      <div style="margin-bottom:16px;">
        <label style="display:block;font-size:0.85rem;font-weight:600;color:#1a4d3e;margin-bottom:6px;">Name</label>
        <input type="text" placeholder="Your full name" style="width:100%;padding:12px;border:1.5px solid #cde8da;border-radius:8px;font-size:0.95rem;box-sizing:border-box;" />
      </div>
      <div style="margin-bottom:16px;">
        <label style="display:block;font-size:0.85rem;font-weight:600;color:#1a4d3e;margin-bottom:6px;">Email</label>
        <input type="email" placeholder="you@example.com" style="width:100%;padding:12px;border:1.5px solid #cde8da;border-radius:8px;font-size:0.95rem;box-sizing:border-box;" />
      </div>
      <div style="margin-bottom:24px;">
        <label style="display:block;font-size:0.85rem;font-weight:600;color:#1a4d3e;margin-bottom:6px;">Message</label>
        <textarea rows="4" placeholder="How can we help?" style="width:100%;padding:12px;border:1.5px solid #cde8da;border-radius:8px;font-size:0.95rem;box-sizing:border-box;resize:vertical;"></textarea>
      </div>
      <button style="background:#2DB87A;color:#fff;padding:14px 32px;border-radius:8px;font-weight:700;border:none;cursor:pointer;font-size:1rem;width:100%;">Send Message</button>
    </div>
  </div>
</div>`
  },

  /* ─── DIVIDER ─────────────────────────────────────────────────────────── */
  divider: {
    label: 'Divider',
    icon: 'fa-minus',
    category: 'Layout',
    html: `
<div class="sprout-section" data-title="Section" style="background:#fff;padding:20px 0;">
  <div class="sprout-row" data-title="Row" style="max-width:960px;margin:0 auto;">
    <div class="sprout-element sprout-divider" data-title="Divider">
      <hr style="border:none;border-top:2px solid #e0f2ea;margin:0;" />
    </div>
  </div>
</div>`
  },

  /* ─── FOOTER ──────────────────────────────────────────────────────────── */
  footer: {
    label: 'Footer',
    icon: 'fa-window-minimize',
    category: 'Layout',
    html: `
<div class="sprout-section" data-title="Section" style="background:#1a4d3e;padding:48px 20px;">
  <div class="sprout-row" data-title="Row" style="max-width:960px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:24px;">
    <div class="sprout-column">
      <div class="sprout-element sprout-heading" data-title="Heading">
        <span style="font-size:1.3rem;font-weight:800;color:#2DB87A;">🌱 NP Sprout</span>
        <p style="color:rgba(255,255,255,0.6);font-size:0.85rem;margin-top:8px;">Your Practice. Amplified.</p>
      </div>
    </div>
    <div class="sprout-column">
      <div class="sprout-element sprout-paragraph" data-title="Text">
        <p style="color:rgba(255,255,255,0.5);font-size:0.8rem;text-align:right;">© 2026 NP Sprout. All rights reserved.<br><a href="#" style="color:#2DB87A;">Privacy Policy</a> · <a href="#" style="color:#2DB87A;">Terms of Service</a></p>
      </div>
    </div>
  </div>
</div>`
  },

};
