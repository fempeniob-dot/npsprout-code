import assert from 'node:assert/strict';
import { asksForWebsite, looksLikePage, saysWebsiteExists } from '../lib/copilot/website-request';

for (const words of ['Make me a website', 'Make me a website for my telehealth practice', 'can you create my website', 'cerate y website', 'Create a new website for me from scratch.', 'Create my website. I want it calm and welcoming.', 'Please build a simple, calm website for my practice', 'I need a website', "I'd like a new website for my clinic", 'Hi! Could you set up my practice website?', 'Find me 10 leads. Then make me a website.', 'Design a modern one-page site for telehealth', 'Make my website', 'Make my website for my practice, calm and light blue', 'make my website please', 'Make my website again', 'Make our website with online booking', 'Create my website light blue', 'Make me a light blue website'])
  assert.ok(asksForWebsite(words), `asks: ${words}`);
for (const words of ['Make my website warmer', 'Make my website look better', 'Make the first heading shorter', 'How do I make a website?', 'What is a website?', 'Create a section for my website', 'Make a post about my website', 'Make my website live', "Don't make me a website yet", 'Is my website ready?', 'Check my website', 'Build a page about ADHD on my website', 'Yes, rebuild it', 'Change my hours', 'Create a website checklist', 'I want my website to say I take Aetna', 'Make my website light blue.', 'Make my website green', 'Make the whole website dark green', 'Make our site a bit softer', 'Make my practice website all purple', 'Make my website #C9DDD1', 'Make my website in Spanish', 'Make my website calm and simple', 'Make a green button on my website', 'Make a short post for the website', 'Create a contact section on our website'])
  assert.ok(!asksForWebsite(words), `does not ask: ${words}`);

for (const text of ['Your website is ready. I created Home and About.', 'I created your website and saved it as a draft in My Website.', 'Created your website.', 'Done. Your website is created and saved as a draft.', 'Your website is created. Do you want a different color?', "I've built your new site!", "Here's your website draft:", "Your website's first draft is ready, Sam."])
  assert.ok(saysWebsiteExists(text), `claims: ${text}`);
for (const text of ["Your website isn't started yet, because no services are listed.", 'Once your website is created, I will check it.', 'Your website was not made, and nothing was saved.', 'Which services do you offer by telehealth?', 'I can make your website now.', 'You have no website yet.'])
  assert.ok(!saysWebsiteExists(text), `no claim: ${text}`);

for (const text of ['Here is your website draft:\n\n# Clearwater\n\n## Home\nCare from home.\n\n## Services\nADHD', '```html\n<h1>Hi</h1>\n```', '<div><h1>Clearwater</h1><p>Care</p></div>', '**Home**\nWelcome\n\n**About**\nI am Robin\n\n**Services**\nADHD'])
  assert.ok(looksLikePage(text), `page: ${text.slice(0, 40)}`);
for (const text of ['Your draft has six pages: Home, About, Services, Anxiety, ADHD and Contact.', 'Home: the button goes nowhere.\nAbout: no text yet.\nContact: no phone number.', 'I changed the heading on Home.\n\nWhat changed:\nChanged "a" to "b".'])
  assert.ok(!looksLikePage(text), `not a page: ${text.slice(0, 40)}`);
console.log('website-request: ok'); process.exit(0);
