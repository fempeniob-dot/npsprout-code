// Blume Health - Directory & Channel Listings
// 35 channels: 17 Standard (free), 12 Premium (paid), 6 Social media (social).
// This is a self-contained namespace, separate from lib/listings/registry.ts.

export type DirectoryTier = "free" | "paid" | "social";

export interface DirectoryChannel {
  slug: string;
  name: string;
  category: string;
  tier: DirectoryTier;
  description: string;
  // Approximate price the external directory itself charges a provider to be
  // listed (not something NP Sprout charges). Shown on paid rows so members can
  // weigh the cost before requesting. Third-party prices change — treat as a guide.
  priceNote?: string;
  // Brand domain, used to fetch the listing's real logo at runtime.
  // Leave undefined for channels with no public brand (a monogram is shown).
  domain?: string;
}

// Max number of free (Standard) listings a free-plan user can enable.
// These are managed & verified by our team. Paid plans unlock everything.
export const FREE_LISTING_CAP = 15;

export const DIRECTORY_CHANNELS: DirectoryChannel[] = [
  // ---------------- STANDARD (free) ----------------
  {
    slug: "google",
    name: "Google",
    category: "General",
    tier: "free",
    domain: "google.com",
    description:
      "Google is a powerful platform for healthcare providers to attract more patients to their practice. By creating a business profile on Google, providers can improve their search visibility.",
  },
  {
    slug: "doctor-com",
    name: "Doctor.com",
    category: "Healthcare",
    tier: "free",
    domain: "doctor.com",
    description:
      "Doctor.com is a powerful platform that connects healthcare providers which include both MD and Non-MDs such as Nurse Practitioners, Physician Assistants to their patients.",
  },
  {
    slug: "mintleaf",
    name: "MintLeaf",
    category: "Mental health",
    tier: "free",
    description:
      "MintLeaf is revolutionizing the way therapists and clients connect. By allowing therapists to answer specific questions about their approach to mental health.",
  },
  {
    slug: "microsoft-bing",
    name: "Microsoft Bing",
    category: "General",
    tier: "free",
    domain: "bing.com",
    description:
      "Bing is a major search engine where healthcare providers can list their practices to appear in patient searches. Optimizing visibility on Bing ensures clinics can connect with more patients.",
  },
  {
    slug: "showmelocal",
    name: "ShowMeLocal",
    category: "General",
    tier: "free",
    domain: "showmelocal.com",
    description:
      "ShowMeLocal is a business directory that allows healthcare practices to reach local patients searching for services. Clinics can boost their online visibility and improve local search presence.",
  },
  {
    slug: "webmd",
    name: "WebMD",
    category: "Healthcare",
    tier: "free",
    domain: "webmd.com",
    description:
      "WebMD is a leading source for trustworthy and timely health and medical news and information in the US. Patients come to WebMD to search for providers.",
  },
  {
    slug: "therapyden",
    name: "TherapyDen",
    category: "Mental health",
    tier: "free",
    domain: "therapyden.com",
    description:
      "TherapyDen is revolutionizing the therapist-client connection with its modern and inclusive platform. Finding the right clients is essential for practice's success.",
  },
  {
    slug: "yellow-pages",
    name: "Yellow Pages",
    category: "General",
    tier: "free",
    domain: "yellowpages.com",
    description:
      "Still a go-to for many online users, Yellow Pages listings support both local discovery and higher search engine rankings.",
  },
  {
    slug: "apple-maps",
    name: "Apple Maps",
    category: "General",
    tier: "free",
    domain: "apple.com",
    description:
      "Enhance your visibility and accessibility with Apple Maps. By creating a profile, you'll place your healthcare services at the fingertips of countless potential patients.",
  },
  {
    slug: "healthgrades",
    name: "Healthgrades",
    category: "Healthcare",
    tier: "free",
    domain: "healthgrades.com",
    description:
      "Healthgrades is a U.S.-based online platform that provides information about physicians, hospitals, and healthcare providers. It helps patients find doctors and specialists.",
  },
  {
    slug: "healthline",
    name: "Healthline",
    category: "Healthcare",
    tier: "free",
    domain: "healthline.com",
    description:
      "Healthline is one of the most trusted online health information providers, offering evidence-based articles, medical insights, and wellness guidance.",
  },
  {
    slug: "medical-news-today",
    name: "Medical News Today",
    category: "General",
    tier: "free",
    domain: "medicalnewstoday.com",
    description:
      "Medical News Today is a web-based outlet for medical information and news, targeted at both the general public and physicians.",
  },
  {
    slug: "hotfrog",
    name: "Hotfrog",
    category: "General",
    tier: "free",
    domain: "hotfrog.com",
    description:
      "Hotfrog is a global online business directory helping commercial practices and clinics stand out. It helps improve local search ranking and discoverability.",
  },
  {
    slug: "google-maps",
    name: "Google Maps",
    category: "General",
    tier: "free",
    domain: "google.com",
    description:
      "Google Maps allows patients to find and navigate to healthcare practices easily. By keeping profiles accurate, clinics can increase local discovery.",
  },
  {
    slug: "yelp",
    name: "Yelp",
    category: "General",
    tier: "free",
    domain: "yelp.com",
    description:
      "Yelp is a popular local business directory where patients can discover healthcare providers, read reviews, and leave feedback.",
  },
  {
    slug: "findatopdoc",
    name: "Findatopdoc",
    category: "Healthcare",
    tier: "free",
    domain: "findatopdoc.com",
    description:
      "Findatopdoc helps patients connect with qualified doctors and healthcare professionals across specialties. Providers can showcase their credentials and share medical insights.",
  },
  {
    slug: "vitals",
    name: "Vitals",
    category: "Healthcare",
    tier: "free",
    domain: "vitals.com",
    description:
      "Vitals is a healthcare directory that provides information on doctors, specialists, and medical facilities. Patients use it to read reviews, compare providers, and make informed choices.",
  },

  // ---------------- PREMIUM (paid) ----------------
  {
    slug: "psychology-today",
    name: "Psychology Today",
    category: "Mental health",
    tier: "paid",
    priceNote: "$29.95/mo",
    domain: "psychologytoday.com",
    description:
      "With over 30 million visitors per month, Psychology Today is the go-to resource for people seeking therapy and counseling services.",
  },
  {
    slug: "mental-health-match",
    name: "Mental Health Match",
    category: "Mental health",
    tier: "paid",
    priceNote: "$39/mo or $375/yr",
    domain: "mentalhealthmatch.com",
    description:
      "By joining Mental Health Match, providers gain access to a targeted audience of clients who are actively seeking mental health support. Its innovative matching algorithm ensures high compatibility.",
  },
  {
    slug: "therapist-com",
    name: "Therapist.com",
    category: "Mental health",
    tier: "paid",
    priceNote: "$12.99/mo or $99.99/yr",
    domain: "therapist.com",
    description:
      "Therapist.com is the ultimate hassle-free and budget-friendly platform for therapists and other mental health practitioners seeking meaningful connections with clients.",
  },
  {
    slug: "therapy-for-black-girls",
    name: "Therapy for Black Girls",
    category: "Mental health",
    tier: "paid",
    priceNote: "$25/mo or $300/yr",
    domain: "therapyforblackgirls.com",
    description:
      "Therapy for Black Girls is a mental health platform dedicated to supporting the wellness of Black women and girls. It provides a directory of culturally competent providers.",
  },
  {
    slug: "psychology-encyclopedia",
    name: "Psychology Encyclopedia (PE)",
    category: "General",
    tier: "paid",
    priceNote: "Pricing varies",
    description:
      "Psychology Encyclopedia (PE) is an online resource offering information on psychology, mental health, and therapy practices. It allows providers to share expertise and gain visibility.",
  },
  {
    slug: "vip-health-concierge",
    name: "VIP Health Concierge",
    category: "General",
    tier: "paid",
    priceNote: "Pricing varies",
    description:
      "Premium personal health concierge service with dedicated support and priority access.",
  },
  {
    slug: "theravive",
    name: "Theravive",
    category: "Mental health",
    tier: "paid",
    priceNote: "From $89/mo (or $247–397/yr)",
    domain: "theravive.com",
    description:
      "Theravive is a network of licensed therapists offering in-person and online counseling. The platform emphasizes accessibility, making it easier for patients to find trustworthy care.",
  },
  {
    slug: "executive-health-program",
    name: "Executive Health Program",
    category: "General",
    tier: "paid",
    priceNote: "Pricing varies",
    description:
      "Comprehensive executive health assessment and optimization program for business leaders.",
  },
  {
    slug: "good-counseling",
    name: "Good Counseling",
    category: "Mental health",
    tier: "paid",
    priceNote: "Pricing varies",
    description:
      "Quick Counseling is your strategic partner in elevating your therapy services. As a premier online destination for mental health support, this platform connects you with active seekers.",
  },
  {
    slug: "therapytribe",
    name: "TherapyTribe",
    category: "Mental health",
    tier: "paid",
    priceNote: "$29.95/mo or $299/yr",
    domain: "therapytribe.com",
    description:
      "TherapyTribe is an online community and directory for therapists. It not only connects providers with patients but also fosters a supportive mental health community.",
  },
  {
    slug: "networktherapy",
    name: "NetworkTherapy",
    category: "Mental health",
    tier: "paid",
    priceNote: "$19.95/mo or $199/yr",
    domain: "networktherapy.com",
    description:
      "NetworkTherapy.com is an online directory for mental health professionals. It allows therapists, psychologists, and counselors to showcase services and connect with local clients.",
  },
  {
    slug: "goodtherapy",
    name: "GoodTherapy",
    category: "Mental health",
    tier: "paid",
    priceNote: "From $30.95/mo",
    domain: "goodtherapy.org",
    description:
      "Good Therapy is a trusted online directory connecting people with licensed therapists, counselors, and mental health professionals. The platform promotes ethical therapy.",
  },

  // ---------------- SOCIAL MEDIA (social) ----------------
  {
    slug: "facebook",
    name: "Facebook",
    category: "Social media",
    tier: "social",
    domain: "facebook.com",
    description: "",
  },
  {
    slug: "instagram",
    name: "Instagram",
    category: "Social media",
    tier: "social",
    domain: "instagram.com",
    description: "",
  },
  {
    slug: "linkedin",
    name: "LinkedIn",
    category: "Social media",
    tier: "social",
    domain: "linkedin.com",
    description: "",
  },
  {
    slug: "tiktok",
    name: "TikTok",
    category: "Social media",
    tier: "social",
    domain: "tiktok.com",
    description: "",
  },
  {
    slug: "youtube-shorts",
    name: "YouTube Shorts",
    category: "Social media",
    tier: "social",
    domain: "youtube.com",
    description: "",
  },
  {
    slug: "x-com",
    name: "X.com",
    category: "Social media",
    tier: "social",
    domain: "x.com",
    description: "",
  },
];

// Premium directories offered on every plan, shown first under "Premium listings for free".
// They never count toward FREE_LISTING_CAP.
export const FREE_PREMIUM_SLUGS: string[] = ["psychology-today"];

export const FREE_CHANNELS = DIRECTORY_CHANNELS.filter((c) => c.tier === "free");
export const PAID_CHANNELS = DIRECTORY_CHANNELS.filter((c) => c.tier === "paid");
export const SOCIAL_CHANNELS = DIRECTORY_CHANNELS.filter((c) => c.tier === "social");

export const CHANNEL_BY_SLUG: Record<string, DirectoryChannel> = Object.fromEntries(
  DIRECTORY_CHANNELS.map((c) => [c.slug, c]),
);
