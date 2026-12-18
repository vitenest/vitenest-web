// Starting text. Have it checked against the laws that apply to you before relying on it.
// Each section is [heading, ...paragraphs].

const CONTACT = 'Use the contact form or write to hello@vitenest.com.';

export const LEGAL = {
  privacy: {
    title: 'Privacy Policy',
    intro: 'What ViteNest collects, why, and what you can do about it.',
    sections: [
      ['What you send us', 'When you use the contact, request or newsletter form, we store what you type, including your name and email address if you give them. We use it to answer you and to tell you about new tools if you asked for that.'],
      ['What is collected automatically', 'Our servers may log technical details such as your IP address, browser type and the pages you open. This helps keep the site secure and working.', 'Your choice of light or dark mode is saved in your own browser.'],
      ['Advertising', 'Our websites and apps are paid for by ads. Ads may come from other companies, such as Google. These companies may use cookies or similar technology to choose ads and to measure them, including ads based on your visits to this and other websites.', 'You can turn off personalised ads from Google in your Google Ads Settings. We also count how often an ad is seen and clicked. Those counts do not identify you.'],
      ['Other websites', 'Listings on ViteNest lead to other websites and apps, which may have their own privacy policies. Please read those too.'],
      ['Your choices', `You can ask us to show you, correct or delete the personal data you sent us. ${CONTACT}`],
      ['Children', 'ViteNest is not aimed at children under 13, and we do not knowingly collect their data.'],
      ['Changes', 'If this policy changes, the new version will appear on this page.'],
    ],
  },
  terms: {
    title: 'Terms of Service',
    intro: 'The rules for using ViteNest. By using the site, you agree to them.',
    sections: [
      ['Using the service', 'You may use our tools and apps for free, for personal or business purposes. Do not use them to break the law, to harm others, or to disrupt or overload the service.'],
      ['Ads', 'The service is free because it shows ads. We are not responsible for the products or websites that advertisers promote.'],
      ['Content and ownership', 'ViteNest and its content belong to us or to the people who licensed it to us. What you create with our tools is yours.'],
      ['No guarantee', 'We provide the service as it is. We work to keep it correct and available, but we cannot promise that it will always work or be free of errors.'],
      ['Limit of liability', 'As far as the law allows, we are not liable for losses that come from using the service or from not being able to use it.'],
      ['Changes', 'We may change the service or these terms. The current version is always on this page.'],
      ['Contact', CONTACT],
    ],
  },
  disclaimer: {
    title: 'Disclaimer',
    intro: 'Please read this before relying on our tools.',
    sections: [
      ['General information', 'Our tools and content are for general use. They are not legal, medical, financial or other professional advice. Check important results before you act on them.'],
      ['Links to other websites', 'Some pages link to websites and apps that we do not control. We are not responsible for what they contain.'],
      ['Advertising', 'We earn money from the ads shown on our websites and apps. An ad is not a recommendation from us.'],
      ['Contact', CONTACT],
    ],
  },
};
