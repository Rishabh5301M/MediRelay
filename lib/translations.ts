import type { Language, OrderStatus } from './types';

export interface TranslationPack {
  appName: string;
  subtitle: string;
  emergency911: string;
  emergencyTitle: string;
  emergencyBody: string;
  ems911Label: string;
  clinicPineLabel: string;
  clinicOakridgeLabel: string;
  close: string;
  switchRole: string;
  resetDemoData: string;
  resetting: string;
  simulateClock: string;
  fallbackBannerTitle: string;
  fallbackBannerDesc: string;
  portalTitle: string;
  portalSubtitle: string;
  roles: {
    patient: { title: string; desc: string };
    healthWorker: { title: string; desc: string };
    pharmacy: { title: string; desc: string };
    carrier: { title: string; desc: string };
    admin: { title: string; desc: string };
  };
  statuses: Record<OrderStatus, string>;
  patient: {
    tabMedicines: string;
    tabDeliveries: string;
    daysLeft: string;
    requestRefill: string;
    linkTelehealth: string;
    chainVerifiedBadge: string;
    chainAlertBadge: string;
    ivrTitle: string;
    ivrSubtitle: string;
    ivrPress1: string;
    ivrPress2: string;
    ivrPress9: string;
    ivrVoiceRefill: (med: string) => string;
    ivrVoiceStatus: (code: string, status: string) => string;
    ivrVoiceEmergency: string;
    autoRefillVoice: (med: string, days: number) => string;
    pharmacyPhotoLabel: string;
    enterOtp: string;
    demoHint: string;
    verifyHandoverBtn: string;
    reportDamagedBtn: string;
    simulateScanBtn: string;
    liveScanBtn: string;
  };
  healthWorker: {
    title: string;
    subtitle: string;
    assistedRosterTitle: string;
    registerResidentTitle: string;
    regionalDemandTitle: string;
    regionalPrivacyNote: string;
    raiseRefillBtn: string;
  };
  pharmacy: {
    title: string;
    subtitle: string;
    pendingTitle: string;
    genericToggle: string;
    savingsLabel: string;
    uploadPhotoLabel: string;
    packSealBtn: string;
    packedTitle: string;
    printLabelBtn: string;
  };
  carrier: {
    title: string;
    subtitle: string;
    blindPrivacyBanner: string;
    verifiedBadge: string;
    postTripTitle: string;
    postTripBtn: string;
    acceptBatchBtn: string;
    confirmPickupBtn: string;
    simulateScanBtn: string;
    liveScanBtn: string;
    batchEarnings: string;
  };
  admin: {
    title: string;
    subtitle: string;
    routeMatchTitle: string;
    batchReadyLabel: string;
    autoAssignBtn: string;
    rankedRoutesTitle: string;
    activeBatchesTitle: string;
    simulateRejectBtn: string;
    surgeLabel: string;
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
    appName: 'MediRelay',
    subtitle: 'Last-Mile Rural Medicine Supply Network',
    emergency911: '911 Emergency',
    emergencyTitle: '911 / Local EMS Emergency Notice',
    emergencyBody:
      'MediRelay manages planned chronic-care prescription refills only. For acute symptoms, chest pain, or medical emergencies, dial 911 or contact your nearest regional clinic immediately.',
    ems911Label: 'Emergency Services (EMS / Ambulance)',
    clinicPineLabel: 'Pine Valley Community Clinic',
    clinicOakridgeLabel: 'Oakridge Regional Urgent Care',
    close: 'Close',
    switchRole: 'Switch Role / Sign Out',
    resetDemoData: 'Reset & Seed Demo Data',
    resetting: 'Resetting...',
    simulateClock: 'Simulate +1 Day (Demo Clock)',
    fallbackBannerTitle: 'Local Demo State Active',
    fallbackBannerDesc:
      'Supabase tables are not initialized yet. Run supabase/schema.sql in your Supabase SQL Editor, then click Reset & Seed Demo Data.',
    portalTitle: 'Choose Your Role to Enter MediRelay',
    portalSubtitle:
      'Connecting Metro Central Pharmacy to Pine Valley, Oakridge & Riverbend via trusted community carriers.',
    roles: {
      patient: {
        title: 'Patient / Resident',
        desc: 'Track chronic meds, request refills, inspect sealed bag photos & confirm QR + OTP delivery',
      },
      healthWorker: {
        title: 'Community Health Worker',
        desc: 'Assist non-smartphone residents, register households & monitor anonymized zone demand',
      },
      pharmacy: {
        title: 'Partner Pharmacy',
        desc: 'Verify Rx, apply Generic Rx Discounts, snap seal photo, generate QR & print labels',
      },
      carrier: {
        title: 'Community Carrier',
        desc: 'Post spare-capacity trips, carry blind-privacy batches & verify QR pickup',
      },
      admin: {
        title: 'System Dispatch & Audit Log',
        desc: 'Route Match Engine, Surge Fallback Ladder, Demo Clock & SHA-256 tamper ledger',
      },
    },
    statuses: {
      REFILL_REQUESTED: 'Refill Requested',
      PHARMACY_PACKED: 'Pharmacy Packed',
      ASSIGNED: 'Assigned to Carrier',
      PICKED_UP: 'Picked Up (In Transit)',
      ARRIVED: 'Carrier Arrived',
      DELIVERED: 'Delivered',
      DELIVERED_WITH_ISSUE: 'Delivered (Partial / Missing Item)',
      FALLBACK_COURIER: 'Express Courier / Clinic Stock',
      DAMAGED_REFUNDED: 'Damaged Seal (Escrow Refunded)',
      CANCELLED: 'Cancelled (Invalid Rx)',
    },
    patient: {
      tabMedicines: 'Tab A: My Medicines & Refills',
      tabDeliveries: 'Tab B: Incoming Deliveries',
      daysLeft: 'days left',
      requestRefill: 'Request Refill',
      linkTelehealth: 'Link Telehealth e-Rx',
      chainVerifiedBadge: 'Tamper-Evident Chain Verified \u2713',
      chainAlertBadge: 'Security Alert: Audit Chain Mismatch',
      ivrTitle: 'Feature-Phone IVR Simulator',
      ivrSubtitle: 'Toll-free keypad access for residents without smartphones',
      ivrPress1: 'Press 1: Request Chronic Refill',
      ivrPress2: 'Press 2: Check Delivery Status',
      ivrPress9: 'Press 9: 911 Emergency',
      ivrVoiceRefill: (med) =>
        `Hello from MediRelay. Your refill request for ${med} has been sent to Metro Central Pharmacy.`,
      ivrVoiceStatus: (code, status) =>
        `Your package ${code} is currently ${status}.`,
      ivrVoiceEmergency:
        'MediRelay handles planned refills only. Please dial 911 immediately for medical emergencies.',
      autoRefillVoice: (med, days) =>
        `MediRelay alert: ${med} has ${days} days left. An automatic refill request has been placed.`,
      pharmacyPhotoLabel: 'Pharmacy Sealed Bag Photo',
      enterOtp: 'Enter 4-Digit Delivery OTP',
      demoHint: 'Demo OTP Hint',
      verifyHandoverBtn: 'Verify QR + OTP & Release Escrow',
      reportDamagedBtn: 'Report Damaged Seal (Refund Escrow)',
      simulateScanBtn: 'Simulate QR Scan (Demo Mode)',
      liveScanBtn: 'Scan QR Seal with Camera',
    },
    healthWorker: {
      title: 'Community Health Worker (Assisted Care)',
      subtitle: 'Manage non-smartphone resident refills & plan regional clinic supply',
      assistedRosterTitle: 'Resident Care Roster (Assisted Refills)',
      registerResidentTitle: 'Register Non-Smartphone Resident',
      regionalDemandTitle: 'Anonymized Regional Demand Summary',
      regionalPrivacyNote: 'Aggregated by Zone & Medicine only \u2014 no patient names shown here.',
      raiseRefillBtn: 'Place Refill',
    },
    pharmacy: {
      title: 'Metro Central Partner Pharmacy',
      subtitle: 'Fulfillment only: verify prescriptions, apply Generic Rx discounts, capture bag photo & print QR labels',
      pendingTitle: 'Pending Refill Requests',
      genericToggle: 'Generic Rx Discount',
      savingsLabel: 'Patient Savings',
      uploadPhotoLabel: 'Capture / Upload Sealed Bag Photo',
      packSealBtn: 'Verify Rx, Seal & Generate QR',
      packedTitle: 'Sealed Packages & Printable Labels',
      printLabelBtn: 'Print QR Seal Label',
    },
    carrier: {
      title: 'Community Carrier Portal',
      subtitle: 'Post spare-capacity trips & deliver blind-privacy medicine batches',
      blindPrivacyBanner:
        'Blind Privacy Active: Medicine names, health conditions, and patient names are strictly hidden.',
      verifiedBadge: 'Gov ID Verified \u2022 Rating 4.9\u2605',
      postTripTitle: 'Post My Trip (Auto-Matches Packed Packages)',
      postTripBtn: 'Post Trip & Auto-Match Packages',
      acceptBatchBtn: 'Accept Batch in 1 Tap',
      confirmPickupBtn: 'Confirm Pickup (QR Scan)',
      simulateScanBtn: 'Simulate QR Scan (Demo Mode)',
      liveScanBtn: 'Open Camera QR Scanner',
      batchEarnings: 'Combined Batch Earnings',
    },
    admin: {
      title: 'System Dispatch & SHA-256 Audit Log',
      subtitle: 'Route Match Engine, Surge Fallback Ladder, Demo Clock & cryptographic custody verification',
      routeMatchTitle: 'Auto-Dispatch Route Match Engine',
      batchReadyLabel: 'Destination Batch Ready',
      autoAssignBtn: 'Auto-Assign Best Route',
      rankedRoutesTitle: 'Ranked Community Routes',
      activeBatchesTitle: 'Active Dispatched Batches & Surge Fallback Ladder',
      simulateRejectBtn: 'Simulate Carrier Reject / Timeout',
      surgeLabel: 'Surge Level',
      auditTitle: 'SHA-256 Hash-Chained Custody Audit Log',
      chainVerified: 'Chain Verified: 0 Tampered Records',
      chainTampered: 'TAMPERING DETECTED \u2014 Chain Integrity Broken!',
      simulateTamperBtn: 'Simulate Record Tampering',
      tamperedBlockBadge: 'TAMPERED BLOCK',
      brokenLinkBadge: 'BROKEN DOWNSTREAM LINK',
    },
    speechLang: 'en-US',
  },
  es: {
    appName: 'MediRelay',
    subtitle: 'Red Rural de Suministro Médico de Última Milla',
    emergency911: '911 Emergencia',
    emergencyTitle: 'Aviso de Emergencia Médica 911',
    emergencyBody:
      'MediRelay solo gestiona resurtidos crónicos planificados. En caso de emergencia médica, llame al 911 o acuda a su clínica regional de inmediato.',
    ems911Label: 'Servicios de Emergencia (911)',
    clinicPineLabel: 'Clínica Comunitaria Pine Valley',
    clinicOakridgeLabel: 'Urgencias Regionales Oakridge',
    close: 'Cerrar',
    switchRole: 'Cambiar Rol / Salir',
    resetDemoData: 'Restablecer Datos Demo',
    resetting: 'Restableciendo...',
    simulateClock: 'Simular +1 Día (Reloj Demo)',
    fallbackBannerTitle: 'Modo Demo Local Activo',
    fallbackBannerDesc:
      'Las tablas de Supabase aún no están creadas. Ejecute supabase/schema.sql en Supabase SQL Editor y luego presione Restablecer Datos Demo.',
    portalTitle: 'Seleccione su Rol en MediRelay',
    portalSubtitle:
      'Conectando la Farmacia Metro Central con Pine Valley, Oakridge y Riverbend mediante transportistas comunitarios.',
    roles: {
      patient: {
        title: 'Paciente / Residente',
        desc: 'Ver medicamentos, pedir resurtidos, revisar foto de bolsa sellada y confirmar entrega QR + OTP',
      },
      healthWorker: {
        title: 'Promotor de Salud',
        desc: 'Asistir a residentes sin smartphone, registrar hogares y ver demanda regional anónima',
      },
      pharmacy: {
        title: 'Farmacia Asociada',
        desc: 'Verificar recetas, aplicar descuento genérico, tomar foto del sello e imprimir etiqueta QR',
      },
      carrier: {
        title: 'Transportista Comunitario',
        desc: 'Publicar viajes disponibles, llevar lotes con privacidad ciega y confirmar recogida QR',
      },
      admin: {
        title: 'Despacho y Registro de Auditoría',
        desc: 'Motor de rutas, escalera de respaldo, reloj demo y registro SHA-256 a prueba de manipulación',
      },
    },
    statuses: {
      REFILL_REQUESTED: 'Resurtido Solicitado',
      PHARMACY_PACKED: 'Empacado en Farmacia',
      ASSIGNED: 'Asignado a Transportista',
      PICKED_UP: 'Recogido (En Ruta)',
      ARRIVED: 'Transportista Llegó',
      DELIVERED: 'Entregado',
      DELIVERED_WITH_ISSUE: 'Entregado (Artículo Faltante)',
      FALLBACK_COURIER: 'Mensajería Express / Clínica',
      DAMAGED_REFUNDED: 'Sello Dañado (Reembolsado)',
      CANCELLED: 'Cancelado (Receta Inválida)',
    },
    patient: {
      tabMedicines: 'Pestaña A: Mis Medicamentos',
      tabDeliveries: 'Pestaña B: Entregas Entrantes',
      daysLeft: 'días restantes',
      requestRefill: 'Pedir Resurtido',
      linkTelehealth: 'Vincular Telemedicina e-Rx',
      chainVerifiedBadge: 'Cadena Antimanipulación Verificada \u2713',
      chainAlertBadge: 'Alerta de Seguridad: Error en Cadena',
      ivrTitle: 'Simulador IVR para Teléfono Básico',
      ivrSubtitle: 'Acceso gratuito por teclado para residentes sin smartphone',
      ivrPress1: 'Presione 1: Pedir Resurtido Crónico',
      ivrPress2: 'Presione 2: Consultar Estado',
      ivrPress9: 'Presione 9: Emergencia 911',
      ivrVoiceRefill: (med) =>
        `Hola desde MediRelay. Su solicitud de ${med} fue enviada a Metro Central Pharmacy.`,
      ivrVoiceStatus: (code, status) =>
        `Su paquete ${code} está actualmente en estado: ${status}.`,
      ivrVoiceEmergency:
        'MediRelay es solo para resurtidos planificados. Llame al 911 para emergencias.',
      autoRefillVoice: (med, days) =>
        `Alerta MediRelay: quedan ${days} días de ${med}. Se solicitó un resurtido automático.`,
      pharmacyPhotoLabel: 'Foto de Bolsa Sellada de Farmacia',
      enterOtp: 'Ingrese OTP de 4 Dígitos',
      demoHint: 'OTP Demo',
      verifyHandoverBtn: 'Verificar QR + OTP y Liberar Pago',
      reportDamagedBtn: 'Reportar Sello Dañado (Reembolsar)',
      simulateScanBtn: 'Simular Escaneo QR (Demo)',
      liveScanBtn: 'Escanear QR con Cámara',
    },
    healthWorker: {
      title: 'Promotor de Salud Comunitario',
      subtitle: 'Gestione resurtidos asistidos y planifique demanda regional',
      assistedRosterTitle: 'Lista de Residentes (Resurtidos Asistidos)',
      registerResidentTitle: 'Registrar Residente sin Smartphone',
      regionalDemandTitle: 'Resumen de Demanda Regional Anónima',
      regionalPrivacyNote: 'Agrupado solo por Zona y Medicamento \u2014 sin nombres de pacientes.',
      raiseRefillBtn: 'Pedir Resurtido',
    },
    pharmacy: {
      title: 'Farmacia Asociada Metro Central',
      subtitle: 'Solo despacho: verificar recetas, descuento genérico, foto del sello y etiquetas QR',
      pendingTitle: 'Solicitudes Pendientes',
      genericToggle: 'Descuento Genérico Rx',
      savingsLabel: 'Ahorro del Paciente',
      uploadPhotoLabel: 'Capturar / Subir Foto del Sello',
      packSealBtn: 'Verificar Rx, Sellar y Generar QR',
      packedTitle: 'Paquetes Sellados y Etiquetas',
      printLabelBtn: 'Imprimir Etiqueta QR',
    },
    carrier: {
      title: 'Portal de Transportista Comunitario',
      subtitle: 'Publique viajes disponibles y entregue lotes con privacidad ciega',
      blindPrivacyBanner:
        'Privacidad Ciega Activa: Nombres de medicamentos, condiciones y pacientes están ocultos.',
      verifiedBadge: 'ID Oficial Verificado \u2022 4.9\u2605',
      postTripTitle: 'Publicar Mi Viaje (Auto-Asigna Paquetes)',
      postTripBtn: 'Publicar Viaje y Asignar Paquetes',
      acceptBatchBtn: 'Aceptar Lote en 1 Toque',
      confirmPickupBtn: 'Confirmar Recogida (QR)',
      simulateScanBtn: 'Simular Escaneo QR (Demo)',
      liveScanBtn: 'Abrir Escáner QR',
      batchEarnings: 'Ganancia Total del Lote',
    },
    admin: {
      title: 'Despacho del Sistema y Auditoría SHA-256',
      subtitle: 'Motor de Rutas, Escalera de Respaldo, Reloj Demo y libro criptográfico',
      routeMatchTitle: 'Motor de Asignación Automática de Rutas',
      batchReadyLabel: 'Lote por Destino Listo',
      autoAssignBtn: 'Asignar Mejor Ruta',
      rankedRoutesTitle: 'Rutas Comunitarias Clasificadas',
      activeBatchesTitle: 'Lotes Activos y Escalera de Respaldo',
      simulateRejectBtn: 'Simular Rechazo / Tiempo Agotado',
      surgeLabel: 'Nivel de Tarifa Dinámica',
      auditTitle: 'Registro de Custodia SHA-256',
      chainVerified: 'Cadena Verificada: 0 Registros Alterados',
      chainTampered: '¡MANIPULACIÓN DETECTADA \u2014 Cadena Rota!',
      simulateTamperBtn: 'Simular Manipulación de Registro',
      tamperedBlockBadge: 'BLOQUE ALTERADO',
      brokenLinkBadge: 'ENLACE DESCENDENTE ROTO',
    },
    speechLang: 'es-ES',
  },
  hi: {
    appName: 'मेडीरिले (MediRelay)',
    subtitle: 'लास्ट-माइल ग्रामीण दवा आपूर्ति नेटवर्क',
    emergency911: '911 आपातकाल',
    emergencyTitle: '911 / स्थानीय EMS आपातकालीन सूचना',
    emergencyBody:
      'MediRelay केवल नियमित रिफिल के लिए है। गंभीर लक्षण या चिकित्सा आपात स्थिति में तुरंत 911 पर कॉल करें या नजदीकी क्लिनिक जाएँ।',
    ems911Label: 'आपातकालीन सेवाएँ (911 / एम्बुलेंस)',
    clinicPineLabel: 'पाइन वैली कम्युनिटी क्लिनिक',
    clinicOakridgeLabel: 'ओकरिज रीजनल अर्जेंट केयर',
    close: 'बंद करें',
    switchRole: 'भूमिका बदलें / बाहर निकलें',
    resetDemoData: 'डेमो डेटा रीसेट करें',
    resetting: 'रीसेट हो रहा है...',
    simulateClock: '+1 दिन आगे बढ़ाएँ (डेमो घड़ी)',
    fallbackBannerTitle: 'लोकल डेमो मोड सक्रिय',
    fallbackBannerDesc:
      'Supabase तालिकाएँ अभी सेट नहीं हैं। Supabase SQL Editor में supabase/schema.sql चलाएँ, फिर रीसेट दबाएँ।',
    portalTitle: 'MediRelay में अपनी भूमिका चुनें',
    portalSubtitle:
      'मेट्रो सेंट्रल फ़ार्मेसी को पाइन वैली, ओकरिज और रिवरबेंड से जोड़ने वाला सामुदायिक नेटवर्क।',
    roles: {
      patient: {
        title: 'रोगी / निवासी',
        desc: 'दवा स्टॉक देखें, रिफिल माँगें, सील बैग फोटो जाँचें और QR + OTP डिलीवरी पूरा करें',
      },
      healthWorker: {
        title: 'सामुदायिक स्वास्थ्य कार्यकर्ता',
        desc: 'बिना स्मार्टफोन वाले निवासियों की मदद करें, नए रोगी जोड़ें और क्षेत्रीय मांग देखें',
      },
      pharmacy: {
        title: 'पार्टनर फ़ार्मेसी',
        desc: 'पर्चा सत्यापित करें, जेनेरिक छूट दें, बैग फोटो लें और QR लेबल प्रिंट करें',
      },
      carrier: {
        title: 'कम्युनिटी कैरियर',
        desc: 'खाली क्षमता वाली यात्रा पोस्ट करें, ब्लाइंड-प्राइवेसी बैच ले जाएँ और QR पिकअप करें',
      },
      admin: {
        title: 'सिस्टम डिस्पैच व ऑडिट लॉग',
        desc: 'रूट मैच इंजन, सर्ज फ़ॉलबैक लैडर, डेमो घड़ी और SHA-256 छेड़छाड़ लॉग',
      },
    },
    statuses: {
      REFILL_REQUESTED: 'रिफिल अनुरोधित',
      PHARMACY_PACKED: 'फ़ार्मेसी में पैक',
      ASSIGNED: 'कैरियर को सौंपा गया',
      PICKED_UP: 'रास्ते में (पिकअप)',
      ARRIVED: 'कैरियर पहुँच गया',
      DELIVERED: 'डिलीवर हो गया',
      DELIVERED_WITH_ISSUE: 'डिलीवर (आंशिक / कम आइटम)',
      FALLBACK_COURIER: 'एक्सप्रेस कूरियर / क्लिनिक स्टॉक',
      DAMAGED_REFUNDED: 'सील क्षतिग्रस्त (एस्क्रो रिफंड)',
      CANCELLED: 'रद्द (अमान्य Rx)',
    },
    patient: {
      tabMedicines: 'टैब A: मेरी दवाइयाँ व रिफिल',
      tabDeliveries: 'टैब B: आने वाली डिलीवरी',
      daysLeft: 'दिन शेष',
      requestRefill: 'रिफिल माँगें',
      linkTelehealth: 'टेलीहेल्थ e-Rx जोड़ें',
      chainVerifiedBadge: 'टेम्पर-एविडेंट चेन सत्यापित \u2713',
      chainAlertBadge: 'सुरक्षा चेतावनी: चेन असंगति',
      ivrTitle: 'फीचर-फोन IVR सिम्युलेटर',
      ivrSubtitle: 'बिना स्मार्टफोन वाले निवासियों के लिए टोल-फ्री कीपैड सेवा',
      ivrPress1: '1 दबाएँ: नियमित रिफिल माँगें',
      ivrPress2: '2 दबाएँ: डिलीवरी स्थिति जानें',
      ivrPress9: '9 दबाएँ: 911 आपातकाल',
      ivrVoiceRefill: (med) =>
        `MediRelay में आपका स्वागत है। ${med} के लिए रिफिल अनुरोध मेट्रो सेंट्रल फ़ार्मेसी को भेज दिया गया है।`,
      ivrVoiceStatus: (code, status) =>
        `आपका पैकेज ${code} अभी ${status} स्थिति में है।`,
      ivrVoiceEmergency:
        'MediRelay केवल नियमित रिफिल के लिए है। आपात स्थिति में 911 पर कॉल करें।',
      autoRefillVoice: (med, days) =>
        `चेतावनी! ${med} केवल ${days} दिन की बची है। ऑटो-रिफिल अनुरोध भेज दिया गया है।`,
      pharmacyPhotoLabel: 'फ़ार्मेसी द्वारा सील बैग की फोटो',
      enterOtp: '4-अंकीय डिलीवरी OTP दर्ज करें',
      demoHint: 'डेमो OTP संकेत',
      verifyHandoverBtn: 'QR + OTP सत्यापित करें और एस्क्रो रिलीज़ करें',
      reportDamagedBtn: 'क्षतिग्रस्त सील रिपोर्ट करें (रिफंड)',
      simulateScanBtn: 'QR स्कैन सिम्युलेट करें (डेमो)',
      liveScanBtn: 'कैमरे से QR स्कैन करें',
    },
    healthWorker: {
      title: 'सामुदायिक स्वास्थ्य कार्यकर्ता (सहायता)',
      subtitle: 'बिना स्मार्टफोन वाले निवासियों के रिफिल और क्षेत्रीय मांग का प्रबंधन करें',
      assistedRosterTitle: 'निवासी देखभाल सूची (सहायता रिफिल)',
      registerResidentTitle: 'बिना स्मार्टफोन वाला निवासी जोड़ें',
      regionalDemandTitle: 'गोपनीय क्षेत्रीय मांग सारांश',
      regionalPrivacyNote: 'केवल ज़ोन और दवा के अनुसार \u2014 कोई रोगी नाम नहीं दिखाया जाता।',
      raiseRefillBtn: 'रिफिल भेजें',
    },
    pharmacy: {
      title: 'मेट्रो सेंट्रल पार्टनर फ़ार्मेसी',
      subtitle: 'केवल पैकिंग: Rx जाँचें, जेनेरिक छूट दें, बैग फोटो अपलोड करें और QR लेबल प्रिंट करें',
      pendingTitle: 'लंबित रिफिल अनुरोध',
      genericToggle: 'जेनेरिक Rx छूट',
      savingsLabel: 'रोगी की बचत',
      uploadPhotoLabel: 'सील बैग की फोटो लें / अपलोड करें',
      packSealBtn: 'Rx सत्यापित करें, सील व QR बनाएँ',
      packedTitle: 'सील किए गए पैकेज व प्रिंट लेबल',
      printLabelBtn: 'QR सील लेबल प्रिंट करें',
    },
    carrier: {
      title: 'कम्युनिटी कैरियर पोर्टल',
      subtitle: 'खाली क्षमता वाली यात्रा पोस्ट करें और ब्लाइंड-प्राइवेसी बैच पहुँचाएँ',
      blindPrivacyBanner:
        'ब्लाइंड गोपनीयता सक्रिय: दवा का नाम, रोग और रोगी का नाम पूरी तरह छिपा है।',
      verifiedBadge: 'सरकारी ID सत्यापित \u2022 रेटिंग 4.9\u2605',
      postTripTitle: 'मेरी यात्रा पोस्ट करें (ऑटो-मैच पैकेज)',
      postTripBtn: 'यात्रा पोस्ट करें व पैकेज मैच करें',
      acceptBatchBtn: '1 टैप में बैच स्वीकार करें',
      confirmPickupBtn: 'पिकअप की पुष्टि करें (QR स्कैन)',
      simulateScanBtn: 'QR स्कैन सिम्युलेट करें (डेमो)',
      liveScanBtn: 'कैमरा QR स्कैनर खोलें',
      batchEarnings: 'कुल बैच कमाई',
    },
    admin: {
      title: 'सिस्टम डिस्पैच व SHA-256 ऑडिट लॉग',
      subtitle: 'रूट मैच इंजन, सर्ज फ़ॉलबैक लैडर, डेमो घड़ी और क्रिप्टोग्राफिक लॉग',
      routeMatchTitle: 'ऑटो-डिस्पैच रूट मैच इंजन',
      batchReadyLabel: 'गंतव्य बैच तैयार',
      autoAssignBtn: 'सर्वश्रेष्ठ रूट असाइन करें',
      rankedRoutesTitle: 'रैंक किए गए कम्युनिटी रूट',
      activeBatchesTitle: 'सक्रिय बैच व सर्ज फ़ॉलबैक लैडर',
      simulateRejectBtn: 'कैरियर अस्वीकार / टाइमआउट सिम्युलेट करें',
      surgeLabel: 'सर्ज स्तर',
      auditTitle: 'SHA-256 हैश-चेन कस्टडी लॉग',
      chainVerified: 'चेन सत्यापित: 0 छेड़छाड़ रिकॉर्ड',
      chainTampered: 'छेड़छाड़ पकड़ी गई \u2014 चेन अखंडता टूटी!',
      simulateTamperBtn: 'रिकॉर्ड छेड़छाड़ सिम्युलेट करें',
      tamperedBlockBadge: 'छेड़छाड़ ब्लॉक',
      brokenLinkBadge: 'टूटा हुआ डाउनस्ट्रीम लिंक',
    },
    speechLang: 'hi-IN',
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
    // Ignore speech synthesis failures on unsupported environments
  }
}
