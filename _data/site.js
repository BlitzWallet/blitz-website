// Single source for URLs and navigation used by every Eleventy page.
const links = {
  appStore: "https://apps.apple.com/us/app/blitz-wallet/id6476810582",
  playStore: "https://play.google.com/store/apps/details?id=com.blitzwallet",
  web: "https://wallet.blitzwalletapp.com",
  pos: "https://pay.blitzwalletapp.com",
  recover: "https://recover.blitzwalletapp.com",
  github: "https://github.com/BlitzWallet/BlitzWallet",
  x: "https://twitter.com/blitzwalletapp",
  download: "/pages/download/",
};

export default {
  name: "Blitz Wallet",
  origin: "https://blitzwalletapp.com",
  year: new Date().getFullYear(),
  links,

  // Primary nav. Items with `groups` open the features panel.
  nav: [
    {
      label: "Features",
      href: "/features/",
      groups: [
        {
          title: "Pay and get paid",
          items: [
            { label: "Pay contacts", href: "/pages/bitcoin-wallet/", note: "Send by name, free between Blitz users", icon: "users" },
            { label: "Gifts", href: "/pages/gifts/", note: "Send Bitcoin with a link", icon: "gift" },
            { label: "Pools", href: "/pages/pools/", note: "Collect money as a group", icon: "hand-coins" },
            { label: "Lightning address", href: "/pages/lightning-address/", note: "you@blitzwalletapp.com", icon: "at-sign" },
          ],
        },
        {
          title: "Save and organize",
          items: [
            { label: "Accounts", href: "/pages/accounts/", note: "Spending, savings and business", icon: "wallet" },
            { label: "Dollar Goals", href: "/pages/dollar-goals/", note: "Save toward something in dollars", icon: "target" },
            { label: "Stablecoins", href: "/pages/stablecoins/", note: "Hold and swap USD", icon: "circle-dollar-sign" },
            { label: "Analytics", href: "/pages/analytics/", note: "See where your money goes", icon: "chart-column" },
          ],
        },
        {
          title: "For business & spend",
          items: [
            { label: "Merchants", href: "/pages/merchants/", note: "Places that accept Bitcoin", icon: "store" },
            { label: "Gift Cards", href: "/pages/gift-cards/", note: "Shop everyday brands with BTC", icon: "credit-card" },
            { label: "Point of Sale", href: "/pages/point-of-sale/", note: "Take Bitcoin at the counter", icon: "calculator" },
            { label: "Wallet Connect", href: "/pages/nwc/", note: "Connect apps with budgets", icon: "plug" },
            { label: "All features", href: "/features/", note: "Everything Blitz can do" },
          ],
        },
      ],
    },
    { label: "Security", href: "/pages/security/" },
    { label: "Learn", href: "/learn/" },
    { label: "About", href: "/pages/about/" },
  ],

  footer: [
    {
      title: "Products",
      items: [
        { label: "Mobile app", href: links.download },
        { label: "Web wallet", href: links.web },
        { label: "Point of Sale", href: "/pages/point-of-sale/" },
        { label: "Recovery tool", href: links.recover },
      ],
    },
    {
      title: "Wallet",
      items: [
        { label: "Lightning wallet", href: "/pages/lightning-wallet/" },
        { label: "Spark wallet", href: "/pages/spark-wallet/" },
        { label: "Self-custody", href: "/pages/self-custody/" },
        { label: "Security and recovery", href: "/pages/security/" },
      ],
    },
    {
      title: "Company",
      items: [
        { label: "About", href: "/pages/about/" },
        { label: "Blog", href: "/pages/blog/" },
        { label: "Learn", href: "/learn/" },
        { label: "FAQ", href: "/pages/faq/" },
        { label: "Contact", href: "/pages/contact/" },
        { label: "Brand", href: "/pages/brand/" },
      ],
    },
    {
      title: "Legal",
      items: [
        { label: "Privacy Policy", href: "/pages/privacyPolicy/" },
        { label: "Terms of Use", href: "/pages/terms/" },
        { label: "License", href: "https://www.apache.org/licenses/LICENSE-2.0" },
        { label: "Source code", href: links.github },
      ],
    },
  ],
};
