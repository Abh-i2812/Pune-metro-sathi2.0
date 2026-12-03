import type { Lang } from '../types/metro';

export interface Translations {
  appName: string;
  chooseLanguageTitle: string;
  chooseLanguageSubtitle: string;
  continueBtn: string;
  footerDisclaimer: string;
  navPlan: string;
  navMap: string;
  navGuide: string;
  navHelp: string;
  emergencyBtn: string;
  voiceHelpBtn: string;
  seniorVoiceMode: string;
  seniorVoiceDesc: string;
  readAloud: string;
  stopReading: string;
  speakingNow: string;
  whereAreYouTitle: string;
  whereAreYouSubtitle: string;
  searchStationPlaceholder: string;
  photoBoardBtn: string;
  onTrainBtn: string;
  pickOnMapBtn: string;
  imLostBtn: string;
  whereGoingTitle: string;
  whereGoingSubtitle: string;
  changeStartBtn: string;
  startingFromLabel: string;
  goingToLabel: string;
  showMyWayBtn: string;
  arriveByLabel: string;
  arriveByPlaceholder: string;
  leaveAtLabel: string;
  bufferNote: string;
  routeSummaryTitle: string;
  totalTimeLabel: string;
  stopsLabel: string;
  changesLabel: string;
  noChangeLabel: string;
  verifiedBadge: string;
  startStepsBtn: string;
  askGeminiExplain: string;
  explainingRoute: string;
  stepOf: string;
  doneBtn: string;
  prevStepBtn: string;
  arrivedTitle: string;
  arrivedSubtitle: string;
  finishTripBtn: string;
  askStaffNotice: string;
  twoNameTitle: string;
  twoNameBody: string;
  photoReading: string;
  photoNotSure: string;
  photoConfirmBtn: string;
  photoTryAgainBtn: string;
  photoPickHint: string;
  photoUploadLabel: string;
  allLinesTitle: string;
  allLinesSubtitle: string;
  filterAll: string;
  filterPink: string;
  filterPurple: string;
  filterAqua: string;
  setAsStart: string;
  setAsDest: string;
  stationAddress: string;
  helpPoints: string;
  liftsInfo: string;
  platformsInfo: string;
  exitsInfo: string;
  guideTitle: string;
  guideSubtitle: string;
  guideCard1Title: string;
  guideCard1Body: string;
  guideCard2Title: string;
  guideCard2Body: string;
  guideCard3Title: string;
  guideCard3Body: string;
  guideCard4Title: string;
  guideCard4Body: string;
  ticketHelpTitle: string;
  stationInfoTab: string;
  ticketHelpTab: string;
  selectIssueLabel: string;
  whereToGoLabel: string;
  contactsLabel: string;
  copyMessageBtn: string;
  copiedMsg: string;
  txIdPlaceholder: string;
  emergencyTitle: string;
  call112Now: string;
  demoNotice: string;
  metroEmergencyButtonsTitle: string;
  describeEmergencyLabel: string;
  getEmergencyStepsBtn: string;
  voiceDrawerTitle: string;
  voiceDrawerSubtitle: string;
  tapToSpeak: string;
  listeningSpeakNow: string;
  voiceTypePlaceholder: string;
  askVoiceBtn: string;
  openResolvedRoute: string;
  offlineSavedNotice: string;
  popularStopsLabel: string;
  onTrainSubtitle: string;
  towardsLabel: string;
  closeBtn: string;
  useMyLocationBtn: string;
  locationAskTitle: string;
  locationAskBody: string;
  allowLocationBtn: string;
  dismissLocationBtn: string;
  detectingLocation: string;
  locationDeniedMsg: string;
  nearestStationDetected: string;
  nearbyStationsLabel: string;
  outsidePuneNotice: string;
  suggestedDestinationsTitle: string;
  suggestedDestinationsSubtitle: string;
  otherDestinationBtn: string;
  awayLabel: string;
  otherWaysTitle: string;
  servicesTitle: string;
  openFullMapBtn: string;
  tapMapToStartHint: string;
  mapLegendStart: string;
  mapLegendDest: string;
  mapLegendInterchange: string;
  mapLegendBridge: string;
  visualInterchangeTitle: string;
  elevatedLevelLabel: string;
  concourseLevelLabel: string;
  undergroundLevelLabel: string;
  browseStationsBtn: string;
  hideStationsBtn: string;
  changeLinesHere: string;
  talkLiveBtn: string;
  stopLiveBtn: string;
  liveConnecting: string;
  liveConnectedHint: string;
  voiceSpeedLabel: string;
  voiceSpeedSlow: string;
  voiceSpeedNormal: string;
  directGeminiTitle: string;
  directGeminiPlaceholder: string;
  directAskBtn: string;
  youSaidLabel: string;
  geminiRepliedLabel: string;
  voiceBarQuick1: string;
  voiceBarQuick2: string;
  voiceBarQuick3: string;
  autoSpeakShortOn: string;
  autoSpeakShortOff: string;
  walkMinLabel: string;
  autoMinLabel: string;
  pickAreaLabel: string;
  hearSuggestionsBtn: string;
}

export const TRANSLATIONS: Record<Lang, Translations> = {
  en: {
    appName: 'Pune Metro Saathi',
    chooseLanguageTitle: 'Choose your language',
    chooseLanguageSubtitle: 'Simple step-by-step directions for Pune Metro riders in English, Marathi, or Hindi.',
    continueBtn: 'Continue',
    footerDisclaimer: 'Unofficial guide. Check station signs and the Pune Metro app for live updates.',
    navPlan: 'Plan Trip',
    navMap: 'All Lines',
    navGuide: 'Quick Guide',
    navHelp: 'Help & Info',
    emergencyBtn: 'Emergency',
    voiceHelpBtn: 'Voice Saathi',
    seniorVoiceMode: 'Senior Voice Mode (Auto-read steps)',
    seniorVoiceDesc: 'Reads every route step aloud in a calm, slow voice.',
    readAloud: 'Listen',
    stopReading: 'Stop Audio',
    speakingNow: 'Speaking...',
    whereAreYouTitle: 'Where are you?',
    whereAreYouSubtitle: 'Search your starting station, tap the map, or photograph a station sign.',
    searchStationPlaceholder: 'Search station or Civil Court...',
    photoBoardBtn: 'Photo of station board',
    onTrainBtn: "I'm on the train",
    pickOnMapBtn: 'Pick on map',
    imLostBtn: "I'm lost (photo surroundings)",
    whereGoingTitle: 'Where are you going?',
    whereGoingSubtitle: 'Choose your destination station to get platforms, changes, and exits.',
    changeStartBtn: 'Change start',
    startingFromLabel: 'From',
    goingToLabel: 'To',
    showMyWayBtn: 'Show my way',
    arriveByLabel: 'Arrive by (optional)',
    arriveByPlaceholder: 'HH:MM',
    leaveAtLabel: 'Recommended leave time (approx.)',
    bufferNote: 'Includes 10-minute buffer',
    routeSummaryTitle: 'Your Metro Route',
    totalTimeLabel: 'Est. travel',
    stopsLabel: 'Stops',
    changesLabel: 'Changes',
    noChangeLabel: 'Direct train',
    verifiedBadge: 'Verified',
    startStepsBtn: 'Start Step-by-Step Guide',
    askGeminiExplain: 'Simple Explanation',
    explainingRoute: 'Preparing clear guidance...',
    stepOf: 'Step {current} of {total}',
    doneBtn: 'Done — Next Step',
    prevStepBtn: 'Previous',
    arrivedTitle: 'You have arrived',
    arrivedSubtitle: 'Follow exit signs or ask station staff if you need help outside.',
    finishTripBtn: 'Plan Another Trip',
    askStaffNotice: 'Ask station staff.',
    twoNameTitle: 'District Court = Civil Court Interchange',
    twoNameBody: 'Line 3 (Pink) calls it District Court. Purple and Aqua lines meet at Civil Court (District Court Interchange), connected by a ~150 m Foot Overbridge.',
    photoReading: 'Reading your photo...',
    photoNotSure: 'Not sure. Try another photo.',
    photoConfirmBtn: 'Yes, use this station',
    photoTryAgainBtn: 'Try another photo',
    photoPickHint: 'Point camera clearly at the Marathi or English station name board.',
    photoUploadLabel: 'Take or upload a photo',
    allLinesTitle: 'Pune Metro All-Lines Plan',
    allLinesSubtitle: 'Tap any station on Pink, Purple, or Aqua lines to view verified info or set your trip.',
    filterAll: 'All Lines',
    filterPink: 'Pink (Line 3)',
    filterPurple: 'Purple (Line 1)',
    filterAqua: 'Aqua (Line 2)',
    setAsStart: 'Start from here',
    setAsDest: 'Go to this station',
    stationAddress: 'Location / Address',
    helpPoints: 'Help Points & Care',
    liftsInfo: 'Lifts & Escalators',
    platformsInfo: 'Platforms',
    exitsInfo: 'Exits & Landmarks',
    guideTitle: 'Quick Navigation User Guide',
    guideSubtitle: 'How to travel smoothly across Pink, Purple, and Aqua lines.',
    guideCard1Title: '1. Four ways to start',
    guideCard1Body: 'Type any station in English, Marathi, or Hindi, tap a stop on the All-Lines Map, choose "I\'m on the train", or take a photo of a station board.',
    guideCard2Title: '2. District Court / Civil Court Change',
    guideCard2Body: 'Line 3 (Pink) stops at District Court. Purple (underground) and Aqua (elevated) meet at Civil Court Interchange across a ~150 m foot overbridge. Check if separate tickets are needed.',
    guideCard3Title: '3. Talking Voice System for Seniors',
    guideCard3Body: 'Tap "Voice Saathi" at the top to speak your destination in Marathi, Hindi, or English, or turn on Senior Voice Mode so every step is read aloud automatically.',
    guideCard4Title: '4. Honest Directions Only',
    guideCard4Body: 'Platform numbers and exit letters are never guessed. Whenever a sign is not yet verified, the app clearly says "Ask station staff."',
    ticketHelpTitle: 'Ticket, Gate & Station Help',
    stationInfoTab: 'Station Directory',
    ticketHelpTab: 'Ticket & Gate Help',
    selectIssueLabel: 'What happened?',
    whereToGoLabel: 'Where to go',
    contactsLabel: 'Verified Contacts',
    copyMessageBtn: 'Copy message for staff',
    copiedMsg: 'Message copied',
    txIdPlaceholder: 'Transaction / Ticket ID (optional)',
    emergencyTitle: 'Emergency Help',
    call112Now: 'Call 112 now',
    demoNotice: 'Tap any number to call. Nothing is dialled automatically.',
    metroEmergencyButtonsTitle: 'Emergency buttons inside Pune Metro',
    describeEmergencyLabel: 'Describe what happened (optional guide)',
    getEmergencyStepsBtn: 'Show approved steps',
    voiceDrawerTitle: 'Voice Saathi (Talking Assistant)',
    voiceDrawerSubtitle: 'Built for senior citizens and hands-free guidance in English, Marathi, and Hindi.',
    tapToSpeak: 'Tap to Speak',
    listeningSpeakNow: 'Listening... Tap to finish',
    voiceTypePlaceholder: 'Or type: e.g. Take me from Aundh to Swargate',
    askVoiceBtn: 'Ask & Speak',
    openResolvedRoute: 'Open Route & Guide Me',
    offlineSavedNotice: 'Saved offline: your last verified route remains available without signal.',
    popularStopsLabel: 'Key Stops',
    onTrainSubtitle: 'Select the last station your train passed to plan from there.',
    towardsLabel: 'Towards',
    closeBtn: 'Close',
    useMyLocationBtn: 'Use my location',
    locationAskTitle: 'Find your nearest Metro station automatically?',
    locationAskBody: 'Allow location access to detect where you are and see quick destination options from your nearest station.',
    allowLocationBtn: 'Share location & detect',
    dismissLocationBtn: 'Search manually',
    detectingLocation: 'Finding your nearest Pune Metro station...',
    locationDeniedMsg: 'Location permission was declined or unavailable. You can still search or photograph a station board.',
    nearestStationDetected: 'Nearest station to your location',
    nearbyStationsLabel: 'Other nearby stations',
    outsidePuneNotice: 'You appear to be outside the Pune Metro corridor. Showing nearest corridor stations—you can also pick any station manually.',
    suggestedDestinationsTitle: 'Where would you like to go from here?',
    suggestedDestinationsSubtitle: 'Tap a destination below to open step-by-step directions right away.',
    otherDestinationBtn: 'Pick a different destination',
    awayLabel: 'away',
    otherWaysTitle: 'Other ways to start',
    servicesTitle: 'Metro Services & Help',
    openFullMapBtn: 'Open Full Visual Map',
    tapMapToStartHint: 'Tap any station on the map to inspect or start from there.',
    mapLegendStart: 'Start',
    mapLegendDest: 'Destination',
    mapLegendInterchange: 'Change lines',
    mapLegendBridge: '~150 m Foot Bridge',
    visualInterchangeTitle: 'Visual Guide: Changing lines at District Court / Civil Court',
    elevatedLevelLabel: 'Elevated',
    concourseLevelLabel: 'Ticket Gates, Lifts & Escalators',
    undergroundLevelLabel: 'Underground (33.1 m deep)',
    browseStationsBtn: 'Browse all stations',
    hideStationsBtn: 'Hide station list',
    changeLinesHere: 'Change lines here',
    talkLiveBtn: 'Talk Live with Gemini',
    stopLiveBtn: 'End Live Voice',
    liveConnecting: 'Connecting live voice...',
    liveConnectedHint: 'Live voice active — speak anytime in English, Marathi, or Hindi.',
    voiceSpeedLabel: 'Voice Speed',
    voiceSpeedSlow: 'Slow (Seniors)',
    voiceSpeedNormal: 'Normal',
    directGeminiTitle: 'Gemini Direct Help & Sound',
    directGeminiPlaceholder: 'Ask Gemini directly: e.g. Aundh to Swargate, lifts, or ticket help',
    directAskBtn: 'Ask Gemini',
    youSaidLabel: 'You said',
    geminiRepliedLabel: 'Gemini reply',
    voiceBarQuick1: 'District Court to Swargate',
    voiceBarQuick2: 'How do I change at Civil Court?',
    voiceBarQuick3: 'Which metro station is nearest to me?',
    autoSpeakShortOn: 'Auto: ON',
    autoSpeakShortOff: 'Auto: OFF',
    walkMinLabel: 'min walk',
    autoMinLabel: 'min by auto',
    pickAreaLabel: 'Or pick your current area in Pune:',
    hearSuggestionsBtn: 'Voice Suggestions',
  },
  mr: {
    appName: 'पुणे मेट्रो साथी',
    chooseLanguageTitle: 'तुमची भाषा निवडा',
    chooseLanguageSubtitle: 'पुणे मेट्रो प्रवाशांसाठी मराठी, हिंदी किंवा इंग्रजीमध्ये सोपे टप्प्याटप्प्याने मार्गदर्शन.',
    continueBtn: 'पुढे जा',
    footerDisclaimer: 'अनधिकृत मार्गदर्शक. थेट माहितीसाठी स्टेशनचे फलक आणि पुणे मेट्रो अ‍ॅप पहा.',
    navPlan: 'प्रवास',
    navMap: 'सर्व मार्ग',
    navGuide: 'वापर गाईड',
    navHelp: 'मदत व माहिती',
    emergencyBtn: 'आपत्कालीन',
    voiceHelpBtn: 'बोलका साथी',
    seniorVoiceMode: 'ज्येष्ठ नागरिक आवाज मोड (आपोआप वाचन)',
    seniorVoiceDesc: 'प्रत्येक टप्पा शांत व स्पष्ट आवाजात वाचून दाखवतो.',
    readAloud: 'ऐका',
    stopReading: 'थांबवा',
    speakingNow: 'बोलत आहे...',
    whereAreYouTitle: 'तुम्ही कुठे आहात?',
    whereAreYouSubtitle: 'सुरुवातीचे स्टेशन शोधा, नकाशावर निवडा किंवा स्टेशन फलकाचा फोटो काढा.',
    searchStationPlaceholder: 'स्टेशन किंवा ठिकाण शोधा (उदा. सिव्हिल कोर्ट)...',
    photoBoardBtn: 'स्टेशन फलकाचा फोटो काढा',
    onTrainBtn: 'मी ट्रेनमध्ये आहे',
    pickOnMapBtn: 'नकाशावर निवडा',
    imLostBtn: 'मी हरवलो आहे (परिसराचा फोटो)',
    whereGoingTitle: 'तुम्हाला कुठे जायचे आहे?',
    whereGoingSubtitle: 'फलाट, बदल आणि बाहेर पडण्याचा मार्ग पाहण्यासाठी अंतिम स्टेशन निवडा.',
    changeStartBtn: 'सुरुवात बदला',
    startingFromLabel: 'पासून',
    goingToLabel: 'पर्यंत',
    showMyWayBtn: 'मार्ग दाखवा',
    arriveByLabel: 'पोहोचायची वेळ (ऐच्छिक)',
    arriveByPlaceholder: 'तास:मि',
    leaveAtLabel: 'निघण्याची अंदाजे वेळ',
    bufferNote: '१० मिनिटांच्या बफर वेळेसह',
    routeSummaryTitle: 'तुमचा मेट्रो मार्ग',
    totalTimeLabel: 'अंदाजे वेळ',
    stopsLabel: 'स्टेशने',
    changesLabel: 'बदल',
    noChangeLabel: 'थेट गाडी',
    verifiedBadge: 'पडताळलेले',
    startStepsBtn: 'टप्प्याटप्प्याने मार्गदर्शन सुरू करा',
    askGeminiExplain: 'सोप्या भाषेत समजावून सांगा',
    explainingRoute: 'सोपे मार्गदर्शन तयार होत आहे...',
    stepOf: 'पायरी {current} / {total}',
    doneBtn: 'पूर्ण झाले — पुढची पायरी',
    prevStepBtn: 'मागे',
    arrivedTitle: 'तुम्ही पोहोचलात',
    arrivedSubtitle: 'बाहेर जाण्यासाठी एक्झिट चिन्हांचे अनुसरण करा किंवा स्टेशन कर्मचाऱ्यांना विचारा.',
    finishTripBtn: 'नवीन प्रवास शोधा',
    askStaffNotice: 'स्टेशन कर्मचाऱ्यांना विचारा.',
    twoNameTitle: 'जिल्हा न्यायालय = सिव्हिल कोर्ट इंटरचेंज',
    twoNameBody: 'लाईन ३ (पिंक) याला जिल्हा न्यायालय म्हणते. पर्पल आणि अ‍ॅक्वा लाईन सिव्हिल कोर्ट येथे मिळतात. दोन्ही स्टेशन ~१५० मी पादचारी पुलाने जोडलेली आहेत.',
    photoReading: 'तुमचा फोटो वाचत आहे...',
    photoNotSure: 'खात्री नाही. दुसरा फोटो काढून पहा.',
    photoConfirmBtn: 'हो, हेच स्टेशन वापरा',
    photoTryAgainBtn: 'दुसरा फोटो काढा',
    photoPickHint: 'मराठी किंवा इंग्रजी स्टेशन नामफलकाचा स्पष्ट फोटो काढा.',
    photoUploadLabel: 'फोटो काढा किंवा निवडा',
    allLinesTitle: 'पुणे मेट्रो सर्व लाईन नकाशा',
    allLinesSubtitle: 'पडताळलेली माहिती पाहण्यासाठी किंवा प्रवास निवडण्यासाठी कोणत्याही स्टेशनवर टॅप करा.',
    filterAll: 'सर्व लाईन',
    filterPink: 'पिंक (लाईन ३)',
    filterPurple: 'पर्पल (लाईन १)',
    filterAqua: 'अ‍ॅक्वा (लाईन २)',
    setAsStart: 'येथून सुरू करा',
    setAsDest: 'येथे जायचे आहे',
    stationAddress: 'पत्ता / ठिकाण',
    helpPoints: 'मदत केंद्र व सेवा',
    liftsInfo: 'लिफ्ट व एस्केलेटर',
    platformsInfo: 'फलाट (प्लॅटफॉर्म)',
    exitsInfo: 'बाहेर पडण्याचे मार्ग व खुणा',
    guideTitle: 'जलद वापर मार्गदर्शक',
    guideSubtitle: 'पिंक, पर्पल आणि अ‍ॅक्वा लाईनवर सोप्या प्रवासासाठी सूचना.',
    guideCard1Title: '१. सुरुवात करण्याचे ४ मार्ग',
    guideCard1Body: 'मराठी किंवा इंग्रजीत स्टेशन शोधा, सर्व-लाईन नकाशावर निवडा, "मी ट्रेनमध्ये आहे" वापरा किंवा स्टेशन फलकाचा फोटो काढा.',
    guideCard2Title: '२. जिल्हा न्यायालय / सिव्हिल कोर्ट बदल',
    guideCard2Body: 'लाईन ३ (पिंक) जिल्हा न्यायालय येथे थांबते. पर्पल (भुयारी) आणि अ‍ॅक्वा (उन्नत) सिव्हिल कोर्ट इंटरचेंजवर आहेत. ~१५० मी पुलावरून बदल करा.',
    guideCard3Title: '३. ज्येष्ठांसाठी बोलका आवाज मदतनीस',
    guideCard3Body: 'वरच्या "बोलका साथी" बटणावर टॅप करून मराठीत बोलून मार्ग विचारा, किंवा आवाज मोड चालू करा जेणेकरून प्रत्येक पायरी वाचली जाईल.',
    guideCard4Title: '४. अचूक आणि विश्वासार्ह माहिती',
    guideCard4Body: 'फलाट किंवा एक्झिट क्रमांक कधीही अंदाजाने दाखवले जात नाहीत. माहिती नसल्यास "स्टेशन कर्मचाऱ्यांना विचारा." असे स्पष्ट सांगितले जाते.',
    ticketHelpTitle: 'तिकीट, गेट व स्टेशन मदत',
    stationInfoTab: 'स्टेशन माहिती',
    ticketHelpTab: 'तिकीट व गेट मदत',
    selectIssueLabel: 'काय अडचण आली?',
    whereToGoLabel: 'कुठे जावे',
    contactsLabel: 'पडताळलेले संपर्क',
    copyMessageBtn: 'कर्मचाऱ्यांसाठी संदेश कॉपी करा',
    copiedMsg: 'संदेश कॉपी झाला',
    txIdPlaceholder: 'व्यवहार / तिकीट आयडी (ऐच्छिक)',
    emergencyTitle: 'आपत्कालीन मदत',
    call112Now: 'आत्ता ११२ वर कॉल करा',
    demoNotice: 'कॉल करण्यासाठी नंबरवर टॅप करा. कोणताही कॉल आपोआप लागत नाही.',
    metroEmergencyButtonsTitle: 'पुणे मेट्रोमधील आपत्कालीन बटणे',
    describeEmergencyLabel: 'काय घडले ते थोडक्यात सांगा (ऐच्छिक)',
    getEmergencyStepsBtn: 'मान्यताप्राप्त पायऱ्या पहा',
    voiceDrawerTitle: 'बोलका साथी (आवाज मदतनीस)',
    voiceDrawerSubtitle: 'ज्येष्ठ नागरिकांसाठी आणि बोलून प्रवास शोधण्यासाठी मराठी, हिंदी व इंग्रजीमध्ये मदत.',
    tapToSpeak: 'बोलण्यासाठी टॅप करा',
    listeningSpeakNow: 'ऐकत आहे... थांबवण्यासाठी टॅप करा',
    voiceTypePlaceholder: 'किंवा लिहा: उदा. औंध ते स्वारगेट मार्ग दाखवा',
    askVoiceBtn: 'विचारा व ऐका',
    openResolvedRoute: 'हा मार्ग उघडा',
    offlineSavedNotice: 'ऑफलाइन जतन: नेटवर्क नसतानाही तुमचा शेवटचा मार्ग स्क्रीनवर राहील.',
    popularStopsLabel: 'मुख्य स्टेशने',
    onTrainSubtitle: 'तुमची गाडी नुकतीच कोणत्या स्टेशनवरून पुढे आली ते निवडा.',
    towardsLabel: 'दिशा',
    closeBtn: 'बंद करा',
    useMyLocationBtn: 'माझे लोकेशन वापरा',
    locationAskTitle: 'जवळचे मेट्रो स्टेशन आपोआप शोधायचे का?',
    locationAskBody: 'तुम्ही कुठे आहात हे शोधण्यासाठी आणि तेथून जाण्याचे पर्याय पाहण्यासाठी लोकेशन परवानगी द्या.',
    allowLocationBtn: 'लोकेशन तपासा',
    dismissLocationBtn: 'हाताने शोधा',
    detectingLocation: 'जवळचे पुणे मेट्रो स्टेशन शोधत आहे...',
    locationDeniedMsg: 'लोकेशन परवानगी नाकारली गेली किंवा उपलब्ध नाही. कृपया स्टेशन शोधा किंवा फलकाचा फोटो काढा.',
    nearestStationDetected: 'तुमच्या सर्वात जवळचे स्टेशन',
    nearbyStationsLabel: 'जवळची इतर स्टेशने',
    outsidePuneNotice: 'तुम्ही पुणे मेट्रो क्षेत्राबाहेर आहात असे दिसते. सर्वात जवळची स्टेशने दाखवत आहोत—किंवा हाताने निवडा.',
    suggestedDestinationsTitle: 'येथून तुम्हाला कुठे जायचे आहे?',
    suggestedDestinationsSubtitle: 'थेट मार्गदर्शनासाठी खालीलपैकी एका पर्यायावर टॅप करा.',
    otherDestinationBtn: 'वेगळे स्टेशन निवडा',
    awayLabel: 'अंतरावर',
    otherWaysTitle: 'सुरुवातीचे इतर पर्याय',
    servicesTitle: 'सेवा व मदत',
    openFullMapBtn: 'संपूर्ण नकाशा पहा',
    tapMapToStartHint: 'सुरुवात करण्यासाठी नकाशावरील कोणत्याही स्टेशनवर टॅप करा.',
    mapLegendStart: 'सुरुवात',
    mapLegendDest: 'अंतिम स्टेशन',
    mapLegendInterchange: 'लाईन बदल',
    mapLegendBridge: '~१५० मी पादचारी पूल',
    visualInterchangeTitle: 'चित्रमय मार्गदर्शन: जिल्हा न्यायालय / सिव्हिल कोर्ट येथे लाईन बदल',
    elevatedLevelLabel: 'उन्नत (वरचा मजला)',
    concourseLevelLabel: 'तिकीट गेट, लिफ्ट व एस्केलेटर',
    undergroundLevelLabel: 'भुयारी (३३.१ मी खोल)',
    browseStationsBtn: 'सर्व स्टेशने पहा',
    hideStationsBtn: 'स्टेशन यादी लपवा',
    changeLinesHere: 'येथे लाईन बदला',
    talkLiveBtn: 'जेमिनीशी थेट बोला',
    stopLiveBtn: 'थेट संवाद थांबवा',
    liveConnecting: 'थेट आवाज जोडत आहे...',
    liveConnectedHint: 'थेट आवाज सुरू आहे — मराठी, हिंदी किंवा इंग्रजीत कधीही बोला.',
    voiceSpeedLabel: 'आवाजाचा वेग',
    voiceSpeedSlow: 'हळू (ज्येष्ठांसाठी)',
    voiceSpeedNormal: 'सामान्य',
    directGeminiTitle: 'जेमिनी थेट मदत व आवाज',
    directGeminiPlaceholder: 'जेमिनीला थेट विचारा: उदा. औंध ते स्वारगेट, लिफ्ट किंवा तिकीट मदत',
    directAskBtn: 'विचारा',
    youSaidLabel: 'तुम्ही म्हणालात',
    geminiRepliedLabel: 'जेमिनीचे उत्तर',
    voiceBarQuick1: 'जिल्हा न्यायालय ते स्वारगेट',
    voiceBarQuick2: 'सिव्हिल कोर्ट येथे लाईन कशी बदलायची?',
    voiceBarQuick3: 'माझ्या सर्वात जवळचे मेट्रो स्टेशन कोणते?',
    autoSpeakShortOn: 'आपोआप: सुरू',
    autoSpeakShortOff: 'आपोआप: बंद',
    walkMinLabel: 'मि चालत',
    autoMinLabel: 'मि रिक्षाने',
    pickAreaLabel: 'किंवा तुमचा पुण्यातील परिसर निवडा:',
    hearSuggestionsBtn: 'आवाजात सुचवा',
  },
  hi: {
    appName: 'पुणे मेट्रो साथी',
    chooseLanguageTitle: 'अपनी भाषा चुनें',
    chooseLanguageSubtitle: 'पुणे मेट्रो यात्रियों के लिए हिंदी, मराठी या अंग्रेजी में आसान कदम-दर-कदम मार्गदर्शन।',
    continueBtn: 'आगे बढ़ें',
    footerDisclaimer: 'अनौपचारिक मार्गदर्शिका। लाइव अपडेट के लिए स्टेशन बोर्ड और पुणे मेट्रो ऐप देखें।',
    navPlan: 'यात्रा योजना',
    navMap: 'सभी लाइनें',
    navGuide: 'त्वरित गाइड',
    navHelp: 'मदद व जानकारी',
    emergencyBtn: 'आपातकाल',
    voiceHelpBtn: 'बोलने वाला साथी',
    seniorVoiceMode: 'वरिष्ठ नागरिक आवाज़ मोड (ऑटो-रीड)',
    seniorVoiceDesc: 'हर कदम को शांत और स्पष्ट आवाज़ में पढ़कर सुनाता है।',
    readAloud: 'सुनें',
    stopReading: 'रोकें',
    speakingNow: 'बोल रहा है...',
    whereAreYouTitle: 'आप कहाँ हैं?',
    whereAreYouSubtitle: 'अपना शुरुआती स्टेशन खोजें, मैप पर चुनें या स्टेशन बोर्ड की फोटो लें।',
    searchStationPlaceholder: 'स्टेशन या स्थान खोजें (जैसे सिविल कोर्ट)...',
    photoBoardBtn: 'स्टेशन बोर्ड की फोटो लें',
    onTrainBtn: 'मैं ट्रेन में हूँ',
    pickOnMapBtn: 'मैप पर चुनें',
    imLostBtn: 'मैं रास्ता भटक गया (आसपास की फोटो)',
    whereGoingTitle: 'आप कहाँ जा रहे हैं?',
    whereGoingSubtitle: 'प्लेटफॉर्म, लाइन बदलाव और निकास जानने के लिए गंतव्य स्टेशन चुनें।',
    changeStartBtn: 'शुरुआत बदलें',
    startingFromLabel: 'से',
    goingToLabel: 'तक',
    showMyWayBtn: 'रास्ता दिखाएं',
    arriveByLabel: 'पहुंचने का समय (वैकल्पिक)',
    arriveByPlaceholder: 'HH:MM',
    leaveAtLabel: 'निकलने का अनुमानित समय',
    bufferNote: '10 मिनट के बफर समय सहित',
    routeSummaryTitle: 'आपका मेट्रो मार्ग',
    totalTimeLabel: 'अनुमानित समय',
    stopsLabel: 'स्टॉप',
    changesLabel: 'बदलाव',
    noChangeLabel: 'सीधी ट्रेन',
    verifiedBadge: 'सत्यापित',
    startStepsBtn: 'कदम-दर-कदम गाइड शुरू करें',
    askGeminiExplain: 'सरल शब्दों में समझाएं',
    explainingRoute: 'सरल मार्गदर्शन तैयार हो रहा है...',
    stepOf: 'कदम {current} / {total}',
    doneBtn: 'पूरा हुआ — अगला कदम',
    prevStepBtn: 'पिछला',
    arrivedTitle: 'आप पहुँच गए हैं',
    arrivedSubtitle: 'बाहर निकलने के संकेतों का पालन करें या मदद के लिए स्टेशन स्टाफ से पूछें।',
    finishTripBtn: 'नई यात्रा योजना बनाएं',
    askStaffNotice: 'स्टेशन स्टाफ से पूछें।',
    twoNameTitle: 'जिला न्यायालय = सिविल कोर्ट इंटरचेंज',
    twoNameBody: 'लाइन 3 (पिंक) इसे जिला न्यायालय कहती है। पर्पल और एक्वा लाइनें सिविल कोर्ट इंटरचेंज पर मिलती हैं, जो ~150 मी फुट ओवरब्रिज से जुड़ी हैं।',
    photoReading: 'आपकी फोटो पढ़ी जा रही है...',
    photoNotSure: 'पक्का नहीं है। दूसरी फोटो लेकर देखें।',
    photoConfirmBtn: 'हाँ, यही स्टेशन है',
    photoTryAgainBtn: 'दूसरी फोटो लें',
    photoPickHint: 'हिंदी, मराठी या अंग्रेजी स्टेशन नाम बोर्ड की साफ फोटो लें।',
    photoUploadLabel: 'फोटो लें या अपलोड करें',
    allLinesTitle: 'पुणे मेट्रो सभी लाइनों का प्लान',
    allLinesSubtitle: 'सत्यापित जानकारी देखने या यात्रा सेट करने के लिए किसी भी स्टेशन पर टैप करें।',
    filterAll: 'सभी लाइनें',
    filterPink: 'पिंक (लाइन 3)',
    filterPurple: 'पर्पल (लाइन 1)',
    filterAqua: 'एक्वा (लाइन 2)',
    setAsStart: 'यहाँ से शुरू करें',
    setAsDest: 'यहाँ जाना है',
    stationAddress: 'पता / स्थान',
    helpPoints: 'हेल्प पॉइंट व सेवा',
    liftsInfo: 'लिफ्ट और एस्केलेटर',
    platformsInfo: 'प्लेटफॉर्म',
    exitsInfo: 'निकास और पहचान चिह्न',
    guideTitle: 'त्वरित नेविगेशन गाइड',
    guideSubtitle: 'पिंक, पर्पल और एक्वा लाइनों पर आसानी से यात्रा करने के निर्देश।',
    guideCard1Title: '1. शुरुआत करने के 4 तरीके',
    guideCard1Body: 'स्टेशन का नाम खोजें, सभी लाइनों के मैप पर टैप करें, "मैं ट्रेन में हूँ" चुनें या स्टेशन बोर्ड की फोटो लें।',
    guideCard2Title: '2. जिला न्यायालय / सिविल कोर्ट बदलाव',
    guideCard2Body: 'लाइन 3 (पिंक) जिला न्यायालय पर रुकती है। पर्पल (भूमिगत) और एक्वा (एलिवेटेड) सिविल कोर्ट इंटरचेंज पर हैं। ~150 मी पुल से बदलें।',
    guideCard3Title: '3. बुजुर्गों के लिए बोलने वाला सिस्टम',
    guideCard3Body: 'ऊपर "बोलने वाला साथी" बटन दबाकर बोलकर रास्ता पूछें, या वरिष्ठ नागरिक आवाज़ मोड चालू करें ताकि हर कदम पढ़कर सुनाया जाए।',
    guideCard4Title: '4. केवल सत्यापित जानकारी',
    guideCard4Body: 'प्लेटफॉर्म नंबर या निकास का अंदाजा कभी नहीं लगाया जाता। जानकारी न होने पर "स्टेशन स्टाफ से पूछें।" दिखाया जाता है।',
    ticketHelpTitle: 'टिकट, गेट और स्टेशन मदद',
    stationInfoTab: 'स्टेशन निर्देशिका',
    ticketHelpTab: 'टिकट व गेट मदद',
    selectIssueLabel: 'क्या समस्या हुई?',
    whereToGoLabel: 'कहाँ जाएं',
    contactsLabel: 'सत्यापित संपर्क',
    copyMessageBtn: 'स्टाफ के लिए संदेश कॉपी करें',
    copiedMsg: 'संदेश कॉपी हो गया',
    txIdPlaceholder: 'ट्रांजैक्शन / टिकट आईडी (वैकल्पिक)',
    emergencyTitle: 'आपातकालीन मदद',
    call112Now: 'अभी 112 पर कॉल करें',
    demoNotice: 'कॉल करने के लिए नंबर पर टैप करें। कोई भी कॉल अपने आप नहीं लगती।',
    metroEmergencyButtonsTitle: 'पुणे मेट्रो के अंदर इमरजेंसी बटन',
    describeEmergencyLabel: 'क्या हुआ संक्षेप में बताएं (वैकल्पिक)',
    getEmergencyStepsBtn: 'स्वीकृत कदम दिखाएं',
    voiceDrawerTitle: 'बोलने वाला साथी (वॉइस असिस्टेंट)',
    voiceDrawerSubtitle: 'वरिष्ठ नागरिकों और आसान आवाज़ नेविगेशन के लिए हिंदी, मराठी और अंग्रेजी में सहायता।',
    tapToSpeak: 'बोलने के लिए टैप करें',
    listeningSpeakNow: 'सुन रहा हूँ... रोकने के लिए टैप करें',
    voiceTypePlaceholder: 'या लिखें: जैसे औंध से स्वारगेट का रास्ता बताएं',
    askVoiceBtn: 'पूछें और सुनें',
    openResolvedRoute: 'यह रास्ता खोलें',
    offlineSavedNotice: 'ऑफलाइन सेव: सिग्नल न होने पर भी आपका पिछला रास्ता दिखाई देगा।',
    popularStopsLabel: 'मुख्य स्टेशन',
    onTrainSubtitle: 'आपकी ट्रेन अभी किस स्टेशन से आगे निकली है, वह चुनें।',
    towardsLabel: 'की ओर',
    closeBtn: 'बंद करें',
    useMyLocationBtn: 'मेरा स्थान उपयोग करें',
    locationAskTitle: 'क्या आपका नजदीकी मेट्रो स्टेशन अपने आप खोजें?',
    locationAskBody: 'आप कहाँ हैं यह जानने और यहाँ से जाने के विकल्प देखने के लिए स्थान (लोकेशन) की अनुमति दें।',
    allowLocationBtn: 'लोकेशन से खोजें',
    dismissLocationBtn: 'स्वयं खोजें',
    detectingLocation: 'आपका नजदीकी पुणे मेट्रो स्टेशन खोजा जा रहा है...',
    locationDeniedMsg: 'लोकेशन की अनुमति नहीं मिली या उपलब्ध नहीं है। आप स्टेशन खोज सकते हैं या बोर्ड की फोटो ले सकते हैं।',
    nearestStationDetected: 'आपके सबसे नजदीक का स्टेशन',
    nearbyStationsLabel: 'अन्य नजदीकी स्टेशन',
    outsidePuneNotice: 'आप पुणे मेट्रो क्षेत्र से बाहर दिखाई दे रहे हैं। सबसे नजदीकी स्टेशन दिखाए जा रहे हैं—आप स्वयं भी चुन सकते हैं।',
    suggestedDestinationsTitle: 'आप यहाँ से कहाँ जाना चाहते हैं?',
    suggestedDestinationsSubtitle: 'तुरंत कदम-दर-कदम रास्ता देखने के लिए किसी भी विकल्प पर टैप करें।',
    otherDestinationBtn: 'कोई और स्टेशन चुनें',
    awayLabel: 'दूर',
    otherWaysTitle: 'शुरुआत के अन्य तरीके',
    servicesTitle: 'मेट्रो सेवाएं और मदद',
    openFullMapBtn: 'पूरा विज़ुअल मैप देखें',
    tapMapToStartHint: 'शुरू करने के लिए मैप पर किसी भी स्टेशन पर टैप करें।',
    mapLegendStart: 'शुरुआत',
    mapLegendDest: 'गंतव्य',
    mapLegendInterchange: 'लाइन बदलाव',
    mapLegendBridge: '~150 मी फुट ब्रिज',
    visualInterchangeTitle: 'विज़ुअल गाइड: जिला न्यायालय / सिविल कोर्ट पर लाइन बदलना',
    elevatedLevelLabel: 'एलिवेटेड (ऊपरी स्तर)',
    concourseLevelLabel: 'टिकट गेट, लिफ्ट व एस्केलेटर',
    undergroundLevelLabel: 'भूमिगत (33.1 मी गहरा)',
    browseStationsBtn: 'सभी स्टेशन देखें',
    hideStationsBtn: 'स्टेशन सूची छिपाएं',
    changeLinesHere: 'यहाँ लाइन बदलें',
    talkLiveBtn: 'जेमिनी से लाइव बात करें',
    stopLiveBtn: 'लाइव बात रोकें',
    liveConnecting: 'लाइव आवाज़ जोड़ रहे हैं...',
    liveConnectedHint: 'लाइव आवाज़ चालू है — हिंदी, मराठी या अंग्रेजी में कभी भी बोलें।',
    voiceSpeedLabel: 'आवाज़ की गति',
    voiceSpeedSlow: 'धीमी (वरिष्ठ)',
    voiceSpeedNormal: 'सामान्य',
    directGeminiTitle: 'जेमिनी सीधी मदद और आवाज़',
    directGeminiPlaceholder: 'जेमिनी से सीधे पूछें: जैसे औंध से स्वारगेट, लिफ्ट या टिकट मदद',
    directAskBtn: 'पूछें',
    youSaidLabel: 'आपने कहा',
    geminiRepliedLabel: 'जेमिनी का जवाब',
    voiceBarQuick1: 'जिला न्यायालय से स्वारगेट',
    voiceBarQuick2: 'सिविल कोर्ट पर लाइन कैसे बदलें?',
    voiceBarQuick3: 'मेरे सबसे नजदीक कौन सा मेट्रो स्टेशन है?',
    autoSpeakShortOn: 'ऑटो: चालू',
    autoSpeakShortOff: 'ऑटो: बंद',
    walkMinLabel: 'मिनट पैदल',
    autoMinLabel: 'मिनट ऑटो से',
    pickAreaLabel: 'या पुणे में अपना वर्तमान क्षेत्र चुनें:',
    hearSuggestionsBtn: 'आवाज़ में सुझाव सुनें',
  },
};
