import type { Language, OrderStatus } from './types';

export interface TranslationPack {
  appName: string;
  corridorBadge: string;
  emergency108: string;
  emergencyTitle: string;
  emergencyBody: string;
  ambulanceLabel: string;
  phcKhurdaLabel: string;
  phcNayagarhLabel: string;
  close: string;
  resetDemoData: string;
  resetting: string;
  fallbackBannerTitle: string;
  fallbackBannerDesc: string;
  tabs: {
    villager: string;
    healthWorker: string;
    pharmacy: string;
    saathi: string;
    receiver: string;
  };
  statuses: Record<OrderStatus, string>;
  villager: {
    title: string;
    subtitle: string;
    selectHousehold: string;
    simulateDay: string;
    daysLeft: string;
    autoRefillActive: string;
    refillTriggeredBanner: string;
    linkESanjeevani: string;
    ivrTitle: string;
    ivrSubtitle: string;
    ivrPress1: string;
    ivrPress2: string;
    ivrPress9: string;
    ivrVoiceRefill: (med: string) => string;
    ivrVoiceStatus: (code: string, status: string) => string;
    ivrVoiceEmergency: string;
    autoRefillVoice: (med: string, days: number) => string;
  };
  healthWorker: {
    title: string;
    subtitle: string;
    privacyNotice: string;
    wardDemandTitle: string;
    stockReadinessTitle: string;
    raiseRefillTitle: string;
    raiseRefillBtn: string;
    packagesNeeded: string;
  };
  pharmacy: {
    title: string;
    subtitle: string;
    pendingTitle: string;
    janAushadhiToggle: string;
    savingsLabel: string;
    packSealBtn: string;
    routeMatchTitle: string;
    batchReadyLabel: string;
    autoAssignBtn: string;
    rankedRoutesTitle: string;
    activeBatchesTitle: string;
    simulateRejectBtn: string;
    surgeLabel: string;
  };
  saathi: {
    title: string;
    subtitle: string;
    blindPrivacyBanner: string;
    verifiedBadge: string;
    acceptBatchBtn: string;
    confirmPickupBtn: string;
    simulateScanBtn: string;
    liveScanBtn: string;
    batchEarnings: string;
  };
  receiver: {
    title: string;
    subtitle: string;
    handoverTitle: string;
    enterOtp: string;
    demoHint: string;
    verifyHandoverBtn: string;
    simulateScanBtn: string;
    liveScanBtn: string;
    auditTitle: string;
    chainVerified: string;
    chainTampered: string;
    simulateTamperBtn: string;
    tamperedBlockBadge: string;
    brokenLinkBadge: string;
  };
  speechLang: string;
}

export const TRANSLATIONS: Record<Language, TranslationPack> = {
  en: {
    appName: 'Dawa Saathi',
    corridorBadge: 'Khurda • Nayagarh Corridor',
    emergency108: '108 Emergency',
    emergencyTitle: '108 Medical Emergency Notice',
    emergencyBody:
      'Dawa Saathi handles planned chronic-care refills only. For acute symptoms, chest pain, or emergencies, call 108 Ambulance or your nearest PHC immediately.',
    ambulanceLabel: 'Odisha 108 Ambulance',
    phcKhurdaLabel: 'Khurda District Hospital / PHC',
    phcNayagarhLabel: 'Nayagarh Sub-Centre Helpline',
    close: 'Close',
    resetDemoData: 'Reset & Seed Demo Data',
    resetting: 'Resetting...',
    fallbackBannerTitle: 'Local Demo State Active',
    fallbackBannerDesc:
      'Supabase tables are not initialized yet. Run supabase/schema.sql in your Supabase SQL Editor, then click Reset & Seed Demo Data.',
    tabs: {
      villager: '1. Villager (Refill Radar)',
      healthWorker: '2. Health Worker (Village Pulse)',
      pharmacy: '3. Pharmacy & Route Match',
      saathi: '4. Saathi (Blind Delivery)',
      receiver: '5. Receiver & Audit Log',
    },
    statuses: {
      REFILL_REQUESTED: 'Refill Requested',
      PHARMACY_PACKED: 'Pharmacy Packed',
      ASSIGNED: 'Assigned to Saathi',
      PICKED_UP: 'Picked Up (In Transit)',
      DELIVERED: 'Delivered',
      FALLBACK_COURIER: 'Fallback Courier / Sub-Centre',
    },
    villager: {
      title: 'Refill Radar',
      subtitle: 'Automatic chronic-care tracking before medicines run out',
      selectHousehold: 'Select Household',
      simulateDay: 'Simulate 1 Day Passing (-1 Day)',
      daysLeft: 'days left',
      autoRefillActive: 'Auto-Refill <= 10%',
      refillTriggeredBanner: 'Refill Alert: Medicine dropped to <=10% stock! Auto-order placed.',
      linkESanjeevani: 'Need Prescription? Link e-Sanjeevani',
      ivrTitle: 'Interactive IVR / Missed-Call Simulator',
      ivrSubtitle: 'Works on basic feature phones via toll-free missed call',
      ivrPress1: 'Press 1: Request Chronic Refill',
      ivrPress2: 'Press 2: Check Delivery Status',
      ivrPress9: 'Press 9: 108 Emergency',
      ivrVoiceRefill: (med) =>
        `Namaskar from Dawa Saathi. Refill request received for ${med}. Pharmacy will pack it shortly.`,
      ivrVoiceStatus: (code, status) =>
        `Your package ${code} is currently marked as ${status}.`,
      ivrVoiceEmergency:
        'Dawa Saathi is for planned refills only. Connecting you to 108 Ambulance emergency guidance.',
      autoRefillVoice: (med, days) =>
        `Alert! ${med} has only ${days} days left. Dawa Saathi has automatically triggered your refill order.`,
    },
    healthWorker: {
      title: 'Village Pulse (ASHA / ANM)',
      subtitle: 'Privacy-preserving ward demand aggregation for Kuspalla, Khurda',
      privacyNotice: 'Patient names are strictly masked on this view to protect household privacy.',
      wardDemandTitle: 'Anonymous Ward-Level Demand',
      stockReadinessTitle: 'Village Stock Readiness',
      raiseRefillTitle: 'Raise Refill for Non-Smartphone Household',
      raiseRefillBtn: 'Raise Assisted Refill',
      packagesNeeded: 'units queued',
    },
    pharmacy: {
      title: 'City Pharmacy & Route Match Engine',
      subtitle: 'Verify prescriptions, pack tamper-evident QR seals, and match community carriers',
      pendingTitle: 'Pending Refill Requests',
      janAushadhiToggle: 'Jan Aushadhi Generic Equivalent',
      savingsLabel: 'Patient Savings',
      packSealBtn: 'Verify Rx, Pack & Generate QR Seal',
      routeMatchTitle: 'Route Match Engine & Auto-Batching',
      batchReadyLabel: 'Village Batch Ready',
      autoAssignBtn: 'Auto-Assign Best Route',
      rankedRoutesTitle: 'Ranked Community Routes',
      activeBatchesTitle: 'Active Dispatched Batches & Fallback Ladder',
      simulateRejectBtn: 'Simulate Traveller Reject / Timeout',
      surgeLabel: 'Surge Level',
    },
    saathi: {
      title: 'Saathi (Blind Traveller View)',
      subtitle: 'Zero patient or medicine data exposed — carry sealed packages safely',
      blindPrivacyBanner:
        'Blind Privacy Active: Medicine names, patient names, and conditions are hidden.',
      verifiedBadge: 'Govt ID Verified • Rating 4.9★',
      acceptBatchBtn: 'Accept Batch in 1 Tap',
      confirmPickupBtn: 'Confirm Pickup (QR Scan)',
      simulateScanBtn: 'Simulate QR Scan (Demo Mode)',
      liveScanBtn: 'Open Camera QR Scanner',
      batchEarnings: 'Combined Batch Earnings',
    },
    receiver: {
      title: 'Receiver Hand-Over & Audit Log',
      subtitle: 'Two-Key verification (QR Seal + 4-Digit OTP) & SHA-256 tamper-evident ledger',
      handoverTitle: 'Two-Key Package Hand-Over',
      enterOtp: 'Enter 4-Digit Delivery OTP',
      demoHint: 'Demo Hint OTP',
      verifyHandoverBtn: 'Verify QR + OTP & Release Escrow',
      simulateScanBtn: 'Simulate QR Scan (Demo Mode)',
      liveScanBtn: 'Scan QR Seal with Camera',
      auditTitle: 'SHA-256 Hash-Chained Custody Log',
      chainVerified: 'Chain Verified: 0 Tampered Records',
      chainTampered: 'TAMPERING DETECTED — Chain Integrity Broken!',
      simulateTamperBtn: 'Simulate Record Tampering',
      tamperedBlockBadge: 'TAMPERED BLOCK',
      brokenLinkBadge: 'BROKEN DOWNSTREAM LINK',
    },
    speechLang: 'en-IN',
  },
  hi: {
    appName: 'दवा साथी',
    corridorBadge: 'खुर्दा • नयागढ़ कॉरिडोर',
    emergency108: '108 आपातकालीन',
    emergencyTitle: '108 चिकित्सा आपातकालीन सूचना',
    emergencyBody:
      'दवा साथी केवल नियमित रिफिल के लिए है। गंभीर लक्षण या आपात स्थिति में तुरंत 108 एम्बुलेंस या नजदीकी पीएचसी से संपर्क करें।',
    ambulanceLabel: 'ओडिशा 108 एम्बुलेंस',
    phcKhurdaLabel: 'खुर्दा जिला अस्पताल / पीएचसी',
    phcNayagarhLabel: 'नयागढ़ उप-केंद्र हेल्पलाइन',
    close: 'बंद करें',
    resetDemoData: 'डेमो डेटा रीसेट करें',
    resetting: 'रीसेट हो रहा है...',
    fallbackBannerTitle: 'लोकल डेमो मोड सक्रिय',
    fallbackBannerDesc:
      'Supabase तालिकाएँ अभी सेट नहीं हैं। Supabase SQL Editor में supabase/schema.sql चलाएँ, फिर रीसेट बटन दबाएँ।',
    tabs: {
      villager: '1. ग्रामीण (रिफिल रडार)',
      healthWorker: '2. स्वास्थ्य कार्यकर्ता',
      pharmacy: '3. फार्मेसी व रूट मैच',
      saathi: '4. साथी (ब्लाइंड डिलीवरी)',
      receiver: '5. प्राप्तकर्ता व ऑडिट लॉग',
    },
    statuses: {
      REFILL_REQUESTED: 'रिफिल अनुरोधित',
      PHARMACY_PACKED: 'फार्मेसी में पैक',
      ASSIGNED: 'साथी को सौंपा गया',
      PICKED_UP: 'रास्ते में (पिकअप)',
      DELIVERED: 'डिलीवर हो गया',
      FALLBACK_COURIER: 'फॉल बैक कूरियर / उप-केंद्र',
    },
    villager: {
      title: 'रिफिल रडार',
      subtitle: 'दवा खत्म होने से पहले स्वचालित रिफिल अलर्ट',
      selectHousehold: 'परिवार चुनें',
      simulateDay: '1 दिन आगे बढ़ाएँ (-1 दिन)',
      daysLeft: 'दिन शेष',
      autoRefillActive: 'ऑटो-रिफिल <= 10%',
      refillTriggeredBanner: 'रिफिल अलर्ट: दवा <=10% बची है! ऑटो-ऑर्डर भेजा गया।',
      linkESanjeevani: 'पर्चा चाहिए? ई-संजीवनी जोड़ें',
      ivrTitle: 'इंटरैक्टिव IVR / मिस्ड-कॉल सिम्युलेटर',
      ivrSubtitle: 'साधारण कीपैड फोन पर भी टोल-फ्री मिस्ड कॉल से काम करता है',
      ivrPress1: '1 दबाएँ: नियमित दवा रिफिल माँगें',
      ivrPress2: '2 दबाएँ: डिलीवरी स्थिति जानें',
      ivrPress9: '9 दबाएँ: 108 आपातकालीन',
      ivrVoiceRefill: (med) =>
        `दवा साथी में आपका स्वागत है। ${med} के लिए रिफिल अनुरोध दर्ज हो गया है।`,
      ivrVoiceStatus: (code, status) =>
        `आपका पैकेज ${code} अभी ${status} स्थिति में है।`,
      ivrVoiceEmergency:
        'दवा साथी केवल नियमित दवाइयों के लिए है। आपातकाल के लिए 108 पर कॉल करें।',
      autoRefillVoice: (med, days) =>
        `चेतावनी! ${med} केवल ${days} दिन की बची है। दवा साथी ने आपका रिफिल ऑर्डर भेज दिया है।`,
    },
    healthWorker: {
      title: 'गाँव की स्थिति (आशा / एएनएम)',
      subtitle: 'कुसपल्ला, खुर्दा के लिए गोपनीय वार्ड-वार दवा मांग',
      privacyNotice: 'रोगियों की गोपनीयता के लिए इस स्क्रीन पर नाम छिपाए गए हैं।',
      wardDemandTitle: 'गोपनीय वार्ड-स्तरीय मांग',
      stockReadinessTitle: 'गाँव स्टॉक तैयारी',
      raiseRefillTitle: 'बिना स्मार्टफोन वाले परिवार हेतु रिफिल भेजें',
      raiseRefillBtn: 'सहायता प्राप्त रिफिल भेजें',
      packagesNeeded: 'यूनिट कतार में',
    },
    pharmacy: {
      title: 'सिटी फार्मेसी और रूट मैच इंजन',
      subtitle: 'प्रिस्क्रिप्शन जाँचें, QR सील पैक करें और स्थानीय वाहक चुनें',
      pendingTitle: 'लंबित रिफिल अनुरोध',
      janAushadhiToggle: 'जन औषधि जेनेरिक विकल्प',
      savingsLabel: 'रोगी की बचत',
      packSealBtn: 'Rx सत्यापित करें, पैक व QR सील बनाएँ',
      routeMatchTitle: 'रूट मैच इंजन व ऑटो-बैचिंग',
      batchReadyLabel: 'गाँव बैच तैयार',
      autoAssignBtn: 'सर्वश्रेष्ठ रूट असाइन करें',
      rankedRoutesTitle: 'रैंक किए गए कम्युनिटी रूट',
      activeBatchesTitle: 'सक्रिय बैच व फॉल बैक लैडर',
      simulateRejectBtn: 'यात्री अस्वीकार / टाइमआउट सिम्युलेट करें',
      surgeLabel: 'सर्ज स्तर',
    },
    saathi: {
      title: 'साथी (ब्लाइंड ट्रैवलर व्यू)',
      subtitle: 'रोगी या दवा की कोई जानकारी नहीं दिखती — सुरक्षित डिलीवरी',
      blindPrivacyBanner: 'ब्लाइंड गोपनीयता सक्रिय: दवा का नाम और रोगी की पहचान छिपी है।',
      verifiedBadge: 'सरकारी ID सत्यापित • रेटिंग 4.9★',
      acceptBatchBtn: '1 टैप में बैच स्वीकार करें',
      confirmPickupBtn: 'पिकअप की पुष्टि करें (QR स्कैन)',
      simulateScanBtn: 'QR स्कैन सिम्युलेट करें (डेमो)',
      liveScanBtn: 'कैमरा QR स्कैनर खोलें',
      batchEarnings: 'कुल बैच कमाई',
    },
    receiver: {
      title: 'प्राप्तकर्ता हैंड-ओवर व ऑडिट लॉग',
      subtitle: 'दोहरी कुंजी सत्यापन (QR सील + 4-अंकीय OTP) और SHA-256 लॉग',
      handoverTitle: 'दोहरी कुंजी पैकेज हैंड-ओवर',
      enterOtp: '4-अंकीय डिलीवरी OTP दर्ज करें',
      demoHint: 'डेमो OTP संकेत',
      verifyHandoverBtn: 'QR + OTP सत्यापित करें और एस्क्रो रिलीज़ करें',
      simulateScanBtn: 'QR स्कैन सिम्युलेट करें (डेमो)',
      liveScanBtn: 'कैमरे से QR सील स्कैन करें',
      auditTitle: 'SHA-256 हैश-चेन कस्टडी लॉग',
      chainVerified: 'चेन सत्यापित: 0 छेड़छाड़ रिकॉर्ड',
      chainTampered: 'छेड़छाड़ पकड़ी गई — चेन अखंडता टूटी!',
      simulateTamperBtn: 'रिकॉर्ड छेड़छाड़ सिम्युलेट करें',
      tamperedBlockBadge: 'छेड़छाड़ किया गया ब्लॉक',
      brokenLinkBadge: 'टूटा हुआ डाउनस्ट्रीम लिंक',
    },
    speechLang: 'hi-IN',
  },
  or: {
    appName: 'ଦୱା ସାଥୀ',
    corridorBadge: 'ଖୋର୍ଦ୍ଧା • ନୟାଗଡ଼ କରିଡର',
    emergency108: '୧୦୮ ଜରୁରୀକାଳୀନ',
    emergencyTitle: '୧୦୮ ଡାକ୍ତରୀ ଜରୁରୀକାଳୀନ ସୂଚନା',
    emergencyBody:
      'ଦୱା ସାଥୀ କେବଳ ନିୟମିତ ଔଷଧ ରିଫିଲ୍ ପାଇଁ। ଜରୁରୀକାଳୀନ ପରିସ୍ଥିତିରେ ତୁରନ୍ତ ୧୦୮ ଆମ୍ବୁଲାନ୍ସ କିମ୍ବା ନିକଟସ୍ଥ PHC କୁ କଲ୍ କରନ୍ତୁ।',
    ambulanceLabel: 'ଓଡ଼ିଶା ୧୦୮ ଆମ୍ବୁଲାନ୍ସ',
    phcKhurdaLabel: 'ଖୋର୍ଦ୍ଧା ଜିଲ୍ଲା ଚିକିତ୍ସାଳୟ / PHC',
    phcNayagarhLabel: 'ନୟାଗଡ଼ ଉପ-କେନ୍ଦ୍ର ହେଲ୍ପଲାଇନ',
    close: 'ବନ୍ଦ କରନ୍ତୁ',
    resetDemoData: 'ଡେମୋ ଡାଟା ରିସେଟ୍ କରନ୍ତୁ',
    resetting: 'ରିସେଟ୍ ହେଉଛି...',
    fallbackBannerTitle: 'ଲୋକାଲ୍ ଡେମୋ ମୋଡ୍ ସକ୍ରିୟ',
    fallbackBannerDesc:
      'Supabase ଟେବୁଲ୍ ଏପର୍ଯ୍ୟନ୍ତ ସେଟ୍ ହୋଇନାହିଁ। Supabase SQL Editor ରେ supabase/schema.sql ଚଲାନ୍ତୁ, ତାପରେ ରିସେଟ୍ କରନ୍ତୁ।',
    tabs: {
      villager: '୧. ଗ୍ରାମବାସୀ (ରିଫିଲ୍ ରାଡାର)',
      healthWorker: '୨. ସ୍ୱାସ୍ଥ୍ୟ କର୍ମୀ',
      pharmacy: '୩. ଫାର୍ମାସି ଓ ରୁଟ୍ ମ୍ୟାଚ୍',
      saathi: '୪. ସାଥୀ (ବ୍ଲାଇଣ୍ଡ ଡେଲିଭରି)',
      receiver: '୫. ଗ୍ରହଣକାରୀ ଓ ଅଡିଟ୍ ଲଗ୍',
    },
    statuses: {
      REFILL_REQUESTED: 'ରିଫିଲ୍ ଅନୁରୋଧ',
      PHARMACY_PACKED: 'ଫାର୍ମାସି ପ୍ୟାକ୍ ହୋଇଛି',
      ASSIGNED: 'ସାଥୀଙ୍କୁ ଦିଆଯାଇଛି',
      PICKED_UP: 'ପଠାଯାଇଛି (ଟ୍ରାନଜିଟ୍)',
      DELIVERED: 'ଡେଲିଭରି ହୋଇଛି',
      FALLBACK_COURIER: 'ଫଲବ୍ୟାକ୍ କୁରିଅର୍ / ଉପ-କେନ୍ଦ୍ର',
    },
    villager: {
      title: 'ରିଫିଲ୍ ରାଡାର',
      subtitle: 'ଔଷଧ ସରିବା ପୂର୍ବରୁ ସ୍ୱୟଂଚାଳିତ ରିଫିଲ୍ ସୂଚନା',
      selectHousehold: 'ପରିବାର ବାଛନ୍ତୁ',
      simulateDay: '୧ ଦିନ ଆଗକୁ ବଢ଼ାନ୍ତୁ (-୧ ଦିନ)',
      daysLeft: 'ଦିନ ବାକି',
      autoRefillActive: 'ଅଟୋ-ରିଫିଲ୍ <= ୧୦%',
      refillTriggeredBanner: 'ରିଫିଲ୍ ସତର୍କତା: ଔଷଧ <=୧୦% ବାକି! ଅଟୋ-ଅର୍ଡର ହୋଇଛି।',
      linkESanjeevani: 'ପ୍ରେସକ୍ରିପସନ୍ ଦରକାର? ଇ-ସଞ୍ଜୀବନୀ ଯୋଡ଼ନ୍ତୁ',
      ivrTitle: 'IVR / ମିସ୍‌ଡ୍-କଲ୍ ସିମୁଲେଟର',
      ivrSubtitle: 'ସାଧାରଣ କିପ୍ୟାଡ୍ ଫୋନରେ ମଧ୍ୟ ଟୋଲ୍-ଫ୍ରି ମିସ୍‌ଡ୍ କଲ୍ ଦ୍ୱାରା କାମ କରେ',
      ivrPress1: '୧ ଦବାନ୍ତୁ: ନିୟମିତ ଔଷଧ ରିଫିଲ୍ ମାଗନ୍ତୁ',
      ivrPress2: '୨ ଦବାନ୍ତୁ: ଡେଲିଭରି ସ୍ଥିତି ଜାଣନ୍ତୁ',
      ivrPress9: '୯ ଦବାନ୍ତୁ: ୧୦୮ ଜରୁରୀକାଳୀନ',
      ivrVoiceRefill: (med) =>
        `ଦୱା ସାଥୀରୁ ନମସ୍କାର। ${med} ପାଇଁ ରିଫିଲ୍ ଅନୁରୋଧ ଗ୍ରହଣ କରାଯାଇଛି।`,
      ivrVoiceStatus: (code, status) =>
        `ଆପଣଙ୍କ ପ୍ୟାକେଜ୍ ${code} ବର୍ତ୍ତମାନ ${status} ସ୍ଥିତିରେ ଅଛି।`,
      ivrVoiceEmergency:
        'ଦୱା ସାଥୀ କେବଳ ନିୟମିତ ଔଷଧ ପାଇଁ। ଜରୁରୀକାଳୀନ ପରିସ୍ଥିତିରେ ୧୦୮ କୁ କଲ୍ କରନ୍ତୁ।',
      autoRefillVoice: (med, days) =>
        `ସତର୍କତା! ${med} କେବଳ ${days} ଦିନ ବାକି ଅଛି। ଦୱା ସାଥୀ ଆପଣଙ୍କ ରିଫିଲ୍ ଅର୍ଡର କରିଛି।`,
    },
    healthWorker: {
      title: 'ଗାଁ ସ୍ଥିତି (ଆଶା / ଏଏନଏମ୍)',
      subtitle: 'କୁସପଲ୍ଲା, ଖୋର୍ଦ୍ଧା ପାଇଁ ଗୋପନୀୟ ୱାର୍ଡ-ୱାରି ଔଷଧ ଚାହିଦା',
      privacyNotice: 'ରୋଗୀଙ୍କ ଗୋପନୀୟତା ପାଇଁ ଏହି ସ୍କ୍ରିନରେ ନାମ ଲୁଚାଯାଇଛି।',
      wardDemandTitle: 'ଗୋପନୀୟ ୱାର୍ଡ-ସ୍ତରୀୟ ଚାହିଦା',
      stockReadinessTitle: 'ଗାଁ ଷ୍ଟକ୍ ପ୍ରସ୍ତୁତି',
      raiseRefillTitle: 'ସ୍ମାର୍ଟଫୋନ୍ ନଥିବା ପରିବାର ପାଇଁ ରିଫିଲ୍ ପଠାନ୍ତୁ',
      raiseRefillBtn: 'ସହାୟତା ରିଫିଲ୍ ପଠାନ୍ତୁ',
      packagesNeeded: 'ୟୁନିଟ୍ ଧାଡ଼ିରେ',
    },
    pharmacy: {
      title: 'ସିଟି ଫାର୍ମାସି ଓ ରୁଟ୍ ମ୍ୟାଚ୍ ଇଞ୍ଜିନ୍',
      subtitle: 'ପ୍ରେସକ୍ରିପସନ୍ ଯାଞ୍ଚ, QR ସିଲ୍ ପ୍ୟାକିଂ ଓ ଯାତ୍ରୀ ଚୟନ',
      pendingTitle: 'ବାକି ଥିବା ରିଫିଲ୍ ଅନୁରୋଧ',
      janAushadhiToggle: 'ଜନ ଔଷଧି ଜେନେରିକ୍ ବିକଳ୍ପ',
      savingsLabel: 'ରୋଗୀ ସଞ୍ଚୟ',
      packSealBtn: 'Rx ଯାଞ୍ଚ, ପ୍ୟାକ୍ ଓ QR ସିଲ୍ ତିଆରି କରନ୍ତୁ',
      routeMatchTitle: 'ରୁଟ୍ ମ୍ୟାଚ୍ ଇଞ୍ଜିନ୍ ଓ ଅଟୋ-ବ୍ୟାଚିଂ',
      batchReadyLabel: 'ଗାଁ ବ୍ୟାଚ୍ ପ୍ରସ୍ତୁତ',
      autoAssignBtn: 'ସର୍ବୋତ୍ତମ ରୁଟ୍ ଦିଅନ୍ତୁ',
      rankedRoutesTitle: 'ର୍ୟାଙ୍କ ହୋଇଥିବା କମ୍ୟୁନିଟି ରୁଟ୍',
      activeBatchesTitle: 'ସକ୍ରିୟ ବ୍ୟାଚ୍ ଓ ଫଲବ୍ୟାକ୍ ସିଡ଼ି',
      simulateRejectBtn: 'ଯାତ୍ରୀ ମନା / ଟାଇମଆଉଟ୍ ସିମୁଲେଟ୍ କରନ୍ତୁ',
      surgeLabel: 'ସର୍ଜ ସ୍ତର',
    },
    saathi: {
      title: 'ସାଥୀ (ବ୍ଲାଇଣ୍ଡ ଯାତ୍ରୀ ଦୃଶ୍ୟ)',
      subtitle: 'ରୋଗୀ ବା ଔଷଧର କୌଣସି ତଥ୍ୟ ଦେଖାଯାଏ ନାହିଁ',
      blindPrivacyBanner: 'ବ୍ଲାଇଣ୍ଡ ଗୋପନୀୟତା ସକ୍ରିୟ: ଔଷଧ ନାମ ଓ ରୋଗୀ ପରିଚୟ ଲୁଚାଯାଇଛି।',
      verifiedBadge: 'ସରକାରୀ ID ଯାଞ୍ଚ • ରେଟିଂ 4.9★',
      acceptBatchBtn: '୧ ଟ୍ୟାପରେ ବ୍ୟାଚ୍ ଗ୍ରହଣ କରନ୍ତୁ',
      confirmPickupBtn: 'ପିକଅପ୍ ନିଶ୍ଚିତ କରନ୍ତୁ (QR ସ୍କାନ୍)',
      simulateScanBtn: 'QR ସ୍କାନ୍ ସିମୁଲେଟ୍ କରନ୍ତୁ (ଡେମୋ)',
      liveScanBtn: 'କ୍ୟାମେରା QR ସ୍କାନର ଖୋଲନ୍ତୁ',
      batchEarnings: 'ମୋଟ ବ୍ୟାଚ୍ ଆୟ',
    },
    receiver: {
      title: 'ଗ୍ରହଣକାରୀ ହ୍ୟାଣ୍ଡ-ଓଭର ଓ ଅଡିଟ୍ ଲଗ୍',
      subtitle: 'ଦୁଇ-ଚାବି ଯାଞ୍ଚ (QR ସିଲ୍ + ୪-ଅଙ୍କ OTP) ଓ SHA-256 ଲଗ୍',
      handoverTitle: 'ଦୁଇ-ଚାବି ପ୍ୟାକେଜ୍ ହ୍ୟାଣ୍ଡ-ଓଭର',
      enterOtp: '୪-ଅଙ୍କ ଡେଲିଭରି OTP ଦିଅନ୍ତୁ',
      demoHint: 'ଡେମୋ OTP ସଙ୍କେତ',
      verifyHandoverBtn: 'QR + OTP ଯାଞ୍ଚ ଓ ଏସ୍କ୍ରୋ ରିଲିଜ୍ କରନ୍ତୁ',
      simulateScanBtn: 'QR ସ୍କାନ୍ ସିମୁଲେଟ୍ କରନ୍ତୁ (ଡେମୋ)',
      liveScanBtn: 'କ୍ୟାମେରାରେ QR ସିଲ୍ ସ୍କାନ୍ କରନ୍ତୁ',
      auditTitle: 'SHA-256 ହ୍ୟାଶ୍-ଚେନ୍ କଷ୍ଟଡି ଲଗ୍',
      chainVerified: 'ଚେନ୍ ଯାଞ୍ଚ ହୋଇଛି: ୦ ବିକୃତ ରେକର୍ଡ',
      chainTampered: 'ବିକୃତି ଧରାପଡ଼ିଛି — ଚେନ୍ ଅଖଣ୍ଡତା ଭଙ୍ଗ!',
      simulateTamperBtn: 'ରେକର୍ଡ ବିକୃତି ସିମୁଲେଟ୍ କରନ୍ତୁ',
      tamperedBlockBadge: 'ବିକୃତ ବ୍ଲକ୍',
      brokenLinkBadge: 'ଭଙ୍ଗା ଡାଉନଷ୍ଟ୍ରିମ୍ ଲିଙ୍କ୍',
    },
    speechLang: 'or-IN',
  },
};

export function speakText(text: string, langCode: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const matched =
      voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(langCode.slice(0, 2).toLowerCase())) ??
      voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    if (matched) {
      utterance.voice = matched;
      utterance.lang = matched.lang;
    } else {
      utterance.lang = langCode;
    }
    utterance.rate = 0.96;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Gracefully ignore speech synthesis errors on headless/unsupported browsers
  }
}
