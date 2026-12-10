export const BRAND_TOKENS = {
  deepForest: "#071D1A",
  emerald: "#0E7967",
  citrus: "#C7F36B",
  mist: "#EFF8F4",
  mistFrame: "#E8F3EE",
  obsidianGround: "#061311",
  obsidianSurface: "#0B1F1B",
  obsidianPanel: "#112924",
  obsidianBorder: "#1D3C35",
  white: "#FFFFFF",
  slateInk: "#0C221E",
  mutedInk: "#4A645E",
  borderLight: "#D7E6DF",
  danger: "#C93B2B",
  warning: "#B86E0B",
  success: "#0E7967",
} as const;

export interface StorefrontThemePreset {
  id: string;
  name: string;
  description: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  surfaceColor: string;
  inkColor: string;
  typographyPreset: "geist-editorial" | "clinical-sans" | "modern-apothecary";
}

export const STOREFRONT_THEME_PRESETS: readonly StorefrontThemePreset[] = [
  {
    id: "aether-mist",
    name: "Aether Mist & Emerald",
    description: "Deep Forest typography on airy Mist surfaces with Emerald clinical accents",
    primaryColor: "#0E7967",
    secondaryColor: "#071D1A",
    accentColor: "#C7F36B",
    surfaceColor: "#EFF8F4",
    inkColor: "#071D1A",
    typographyPreset: "geist-editorial",
  },
  {
    id: "apothecary-ivory",
    name: "Botanical Parchment",
    description: "Warm mineral paper surface paired with deep evergreen ink and sage highlight",
    primaryColor: "#145346",
    secondaryColor: "#0E2923",
    accentColor: "#D8EE98",
    surfaceColor: "#F6F8F5",
    inkColor: "#0E2923",
    typographyPreset: "modern-apothecary",
  },
  {
    id: "clinical-porcelain",
    name: "Clinical Porcelain",
    description: "High-contrast sterile daylight palette tuned for maximum medication legibility",
    primaryColor: "#0A6656",
    secondaryColor: "#0D2420",
    accentColor: "#B7EB5F",
    surfaceColor: "#FFFFFF",
    inkColor: "#0D2420",
    typographyPreset: "clinical-sans",
  },
  {
    id: "obsidian-night",
    name: "Nocturne Dispensary",
    description: "Deliberately calibrated low-glare dark mode with crisp Citrus status clarity",
    primaryColor: "#22B89B",
    secondaryColor: "#071D1A",
    accentColor: "#C7F36B",
    surfaceColor: "#071D1A",
    inkColor: "#EFF8F4",
    typographyPreset: "geist-editorial",
  },
] as const;

export const LICENCE_TYPES = [
  {
    code: "FORM_20",
    label: "Form 20 (Retail Drug Licence - General)",
    description: "Retail sale of drugs other than those specified in Schedule C, C(1), and X",
  },
  {
    code: "FORM_21",
    label: "Form 21 (Retail Drug Licence - Schedule C & C1)",
    description: "Retail sale of biological and special products under Schedule C and C(1)",
  },
  {
    code: "FORM_20B",
    label: "Form 20B (Wholesale Licence - General)",
    description: "Wholesale distribution excluding Schedule C, C(1), and X",
  },
  {
    code: "FORM_21B",
    label: "Form 21B (Wholesale Licence - Schedule C & C1)",
    description: "Wholesale distribution of Schedule C and C(1) preparations",
  },
  {
    code: "FORM_20F",
    label: "Form 20F (Restricted Schedule X Licence)",
    description: "Special authorization for narcotic/psychotropic Schedule X formulations",
  },
] as const;

export type LicenceTypeCode = (typeof LICENCE_TYPES)[number]["code"];

export const DRUG_SCHEDULES = {
  OTC: { label: "OTC", requiresPrescription: false, badgeTone: "neutral" },
  SCHEDULE_G: { label: "Schedule G", requiresPrescription: false, badgeTone: "amber" },
  SCHEDULE_H: { label: "Schedule H (Rx)", requiresPrescription: true, badgeTone: "emerald" },
  SCHEDULE_H1: { label: "Schedule H1 (Strict Rx)", requiresPrescription: true, badgeTone: "danger" },
  SCHEDULE_X: { label: "Schedule X (Controlled)", requiresPrescription: true, badgeTone: "danger" },
} as const;

export type DrugScheduleCode = keyof typeof DRUG_SCHEDULES;

export const COMPLIANCE_NOTICES = {
  en: {
    discoveryDisclaimer:
      "Displayed catalog reflects store-declared inventory availability only. It is not medical advice or an automated recommendation.",
    reservationDisclaimer:
      "A pickup reservation is an advisory hold request—not a confirmed sale, online payment, or dispensing authorization. A registered pharmacist must inspect valid original prescriptions in person before dispensing Schedule H, H1, or X medications.",
    unverifiedStoreNotice:
      "Store licence verification is pending review by AetherRx Governance. Public storefront publishing remains locked until verification completes.",
    redactionNotice:
      "Sensitive statutory identifiers, residential details, and specimen signatures are redacted from public copies in accordance with privacy standards.",
  },
  hi: {
    discoveryDisclaimer:
      "प्रदर्शित सूची केवल फार्मेसी द्वारा घोषित दवा उपलब्धता दिखाती है। यह चिकित्सीय सलाह या स्वचालित अनुशंसा नहीं है।",
    reservationDisclaimer:
      "पिकअप आरक्षण केवल एक अनुरोध है—यह पक्की बिक्री या दवा वितरण की स्वीकृति नहीं है। शेड्यूल H, H1 या X दवाओं के लिए पंजीकृत फार्मासिस्ट द्वारा मूल प्रिस्क्रिप्शन की जांच अनिवार्य है।",
    unverifiedStoreNotice:
      "फार्मेसी लाइसेंस सत्यापन अभी लंबित है। सत्यापन पूर्ण होने तक सार्वजनिक वेबसाइट प्रकाशन लॉक है।",
    redactionNotice:
      "गोपनीयता मानकों के अनुसार संवेदनशील व्यक्तिगत पहचान विवरण सार्वजनिक प्रतियों से छिपाए गए हैं।",
  },
} as const;

export const PLATFORM_PLANS = [
  {
    code: "ESSENTIAL",
    name: "Essential Storefront",
    monthlyPriceInr: 1499,
    annualPriceInr: 14990,
    maxMedicines: 5000,
    maxStaff: 4,
    customDomainEnabled: false,
    description: "Verified branded website on .aetherrx.in, batch inventory, and expiry radar.",
  },
  {
    code: "GROWTH",
    name: "Growth Dispensary",
    monthlyPriceInr: 2999,
    annualPriceInr: 29990,
    maxMedicines: 50000,
    maxStaff: 15,
    customDomainEnabled: true,
    description: "Custom domain support, bulk CSV/XLSX import, procurement, and FEFO intelligence.",
  },
  {
    code: "ENTERPRISE",
    name: "Multi-Branch Clinical",
    monthlyPriceInr: 6499,
    annualPriceInr: 64990,
    maxMedicines: 250000,
    maxStaff: 50,
    customDomainEnabled: true,
    description: "High-volume 100k+ SKU catalog performance, priority compliance SLA, and dedicated support.",
  },
] as const;

export type LocaleCode = "en" | "hi";

export const UI_TRANSLATIONS: Record<LocaleCode, Record<string, string>> = {
  en: {
    "nav.overview": "Overview",
    "nav.medicines": "Medicines",
    "nav.inventory": "Batch Inventory",
    "nav.studio": "Website Studio",
    "nav.procurement": "Procurement",
    "nav.enquiries": "Enquiries & Holds",
    "nav.reports": "Reports",
    "nav.documents": "Licences & Docs",
    "nav.settings": "Settings & Billing",
    "storefront.home": "Home",
    "storefront.medicines": "Medicine Stock",
    "storefront.licences": "Licence & Certificates",
    "storefront.about": "About Us",
    "storefront.contact": "Contact",
    "availability.available": "Available",
    "availability.limited": "Limited Stock",
    "availability.out_of_stock": "Out of Stock",
    "availability.contact_store": "Contact Store",
    "action.add_medicine": "Add Medicine",
    "action.update_stock": "Update Stock",
    "action.view_website": "View Website",
    "action.upload_docs": "Upload Documents",
    "action.publish": "Publish Changes",
    "action.save_draft": "Save Draft",
  },
  hi: {
    "nav.overview": "डैशबोर्ड",
    "nav.medicines": "दवा सूची",
    "nav.inventory": "बैच इन्वेंटरी",
    "nav.studio": "वेबसाइट स्टूडियो",
    "nav.procurement": "खरीद एवं सप्लायर",
    "nav.enquiries": "ग्राहक अनुरोध",
    "nav.reports": "रिपोर्ट्स",
    "nav.documents": "लाइसेंस एवं दस्तावेज़",
    "nav.settings": "सेटिंग्स और बिलिंग",
    "storefront.home": "मुख्य पृष्ठ",
    "storefront.medicines": "दवा उपलब्धता",
    "storefront.licences": "लाइसेंस व प्रमाणपत्र",
    "storefront.about": "हमारे बारे में",
    "storefront.contact": "संपर्क करें",
    "availability.available": "उपलब्ध",
    "availability.limited": "सीमित स्टॉक",
    "availability.out_of_stock": "स्टॉक समाप्त",
    "availability.contact_store": "स्टोर से संपर्क करें",
    "action.add_medicine": "नई दवा जोड़ें",
    "action.update_stock": "स्टॉक अपडेट करें",
    "action.view_website": "वेबसाइट देखें",
    "action.upload_docs": "दस्तावेज़ अपलोड",
    "action.publish": "परिवर्तन प्रकाशित करें",
    "action.save_draft": "ड्राफ्ट सहेजें",
  },
};

export function translate(locale: LocaleCode, key: string): string {
  return UI_TRANSLATIONS[locale]?.[key] ?? UI_TRANSLATIONS.en[key] ?? key;
}

export function formatInrFromPaise(paise: number, locale: LocaleCode = "en"): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat(locale === "hi" ? "en-IN" : "en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}
