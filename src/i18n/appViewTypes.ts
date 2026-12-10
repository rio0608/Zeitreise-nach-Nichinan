export interface CuratedCourseTranslation {
  title: string;
  catchphrase: string;
  description: string;
  durationLabel: string;
  estimatedTotalHours: string;
  recommendedTransport: string;
  tags: string[];
  startLocationName: string;
  highlights: string[];
  steps: {
    activityNote: string;
    transferNoteBefore: string;
  }[];
}

export interface AppViewTranslation {
  common: {
    backToList: string;
    back: string;
    close: string;
    cancel: string;
    deleteBtn: string;
    searchBtn: string;
    resetBtn: string;
    all: string;
    minutesUnit: string;
    guestUnit: string;
    honorific: string;
    stepOf: string; // "Step {step} / 3" or "ステップ {step} / 3"
    openInMap: string;
    subtotal: string;
  };
  headerExtras: {
    mascotAlt: string;
    langJaTitle: string;
    langEnTitle: string;
    langZhTitle: string;
    langSearchTitle: string;
    langMenuAria: string;
    clearSearchAria: string;
  };
  footer: {
    helpTitle: string;
    helpFull: string;
    helpShort: string;
    spots: string;
    booking: string;
    myTickets: string;
    admin: string;
  };
  slider: {
    ariaLabel: string;
    dayBadge: string;
    sunsetBadgePrefix: string;
    nightBadge: string;
    allCountLabel: string; // e.g. "All {count} Spots"
    dayShort: string;
    sunsetShort: string;
    nightShort: string;
    prevLabel: string;
    nextLabel: string;
    detailsBtn: string;
    slideAriaPrefix: string;
    allPhotosHeading: string; // "All Spot Photos ({count}):"
  };
  homeExtra: {
    presetLocations: {
      'nichinan-stn': string;
      'miyazaki-apt': string;
      'obi-castle': string;
      'udo-shrine': string;
    };
    gpsLabel: string;
    gpsNotSupported: string;
    gpsLocatedNotice: string;
    gpsFailedNotice: string;
    gpsDeniedNotice: string;
    presetNotice: string; // "Departure set to \"{name}\". Calculating distance and travel time to each spot."
    clearLocationTitle: string;
    searchBtnTitle: string;
    highwayTitle: string;
    openTrafficMap: string;
    openTrafficMapTitle: string;
  };
  spotCardExtra: {
    zoomPhotoAria: string; // "{name} photo enlarged view"
    zoomBtnLabel: string;
    googleMapsTraffic: string;
  };
  weather: {
    spotWeatherTitle: string;
    highShort: string;
    lowShort: string;
    nowLabel: string;
    hourSuffix: string; // e.g. "時" for ja, "h" or ":00"
    loading: string;
    realtimeEst: string;
    codes: {
      c0: string;
      c1: string;
      c2: string;
      c3: string;
      fog: string;
      drizzle: string;
      rain: string;
      showers: string;
      thunder: string;
      fine: string;
      rainy: string;
    };
    advice: {
      rainCoast: string;
      rainOther: string;
      windCoast: string;
      clearStars: string;
      clearMarine: string;
      clearWarm: string;
      clearDefault: string;
      mildDefault: string;
    };
  };
  trafficAndCongestion: {
    highways: {
      r220Name: string;
      r220Section: string;
      r220Mod: string;
      r220Smooth: string;
      r222Name: string;
      r222Section: string;
      r222Mod: string;
      r222Smooth: string;
      portName: string;
      portSection: string;
      portBusy: string;
      portSmooth: string;
    };
    parkingFull: string;
    parkingModerate: string;
    parkingVacant: string;
    reasons: {
      defaultSmooth: string;
      sunmesseUdoPeak: string;
      sunmesseUdoMorning: string;
      sunmesseUdoLateAfternoon: string;
      sunmesseUdoQuiet: string;
      katsuoLunch: string;
      katsuoDinner: string;
      katsuoOpening: string;
      katsuoIdle: string;
      eveningPeak: string;
      eveningPreSunset: string;
      eveningDayQuiet: string;
      obiAfternoon: string;
      obiQuiet: string;
      marinePeak: string;
      marineMorning: string;
      marineQuiet: string;
      natureActive: string;
      natureQuiet: string;
    };
  };
  booking: {
    badgeQr: string;
    pageTitle: string;
    pageSubtitle: string;
    step1Label: string;
    step2Label: string;
    step3Label: string;
    selectSpotLabel: string;
    groupOnlyBadge: string;
    groupGuidanceTitle: string; // "{name} Advance Booking (Groups Only)"
    groupGuidanceBody: string;
    dateLabel: string;
    timeSlotLabel: string;
    hoursLabel: string;
    catDay: string;
    catSunset: string;
    catNight: string;
    catDaySub: string;
    catSunsetSub: string;
    catNightSub: string;
    outOfHours: string;
    timeEnded: string;
    pastBadge: string;
    todayCutoffNotice: string;
    allSlotsEndedToday: string;
    selectedSlotUnavailable: string;
    reasonWithHours: string; // "{reason} ({name} Hours: {hours})"
    switchAvailableSlot: string; // "Select an available slot ({cat})"
    switchTomorrow: string; // "Switch date to tomorrow ({date})"
    chooseSlotPrompt: string;
    timePassedTag: string;
    step1ErrorPast: string;
    step1ErrorOutOfHours: string;
    step1Next: string;
    step1DisabledPast: string;
    step1DisabledHours: string;
    slots: {
      day: [string, string, string, string];
      sunset: [string, string, string];
      night: [string, string, string];
    };
    slotReasons: {
      pastToday: string;
      catClosed: string; // "{cat} is outside operating hours"
      sunmesseSunset: string;
      kayakSunset: string;
      barPreOpen: string;
      onsenPreOpen: string;
      katsuoPreOpen: string;
      katsuoMidBreak: string;
      katsuoLastOrder: string;
      starsEarly: string;
    };
    catShortDay: string;
    catShortSunset: string;
    catShortNight: string;
    groupStep2Title: string;
    groupStep2Desc: string;
    selectGuestsLabel: string;
    adultLabel: string;
    adultAria: string;
    perGuestUnit: string; // "¥{price} / guest"
    groupQuickInput: string;
    childLabel: string;
    childSub: string; // "¥{price} / guest (Free age 3 & under)"
    childAria: string;
    zeroGuestsAlert: string;
    optionsHeading: string; // "Select Plan / Bonus Options (Required for all {total} guests)"
    optionsAllAssigned: string; // "✓ All assigned ({assigned} / {total} guests)"
    optionsRemaining: string; // "Assigned {assigned} / {total} guests ({remaining} more needed)"
    optionsNeedGuest: string;
    optionsLimitReached: string; // "*Limit of total {total} guests reached"
    optionsNeedGuestFirst: string;
    optionDeltaPlus: string; // "+¥{amt} / guest"
    optionDeltaMinus: string; // "-¥{amt} / guest"
    optionDeltaZero: string; // "¥0 / guest"
    optionUsageMax: string; // "Guests (max {max}):"
    assignRemainingBtn: string; // "Assign remaining (+{remaining})"
    decreaseOptionAria: string;
    increaseOptionAria: string;
    optionCountAria: string;
    baseFeeLabel: string; // "Base Fee ({adults} Adults{childrenPart})"
    childrenPart: string; // " / {count} Children"
    optionPrefix: string; // "Option: {name} × {count}"
    noExtraOptionsLabel: string;
    basicPlanNoOptions: string;
    totalTaxIncl: string;
    paymentOnSiteOrOnline: string;
    step2BlockedZero: string;
    step2BlockedOptions: string; // "*Not all {total} guests have options assigned ({remaining} left). Please assign everyone."
    step2ErrZero: string;
    step2ErrOptions: string; // "Please assign options totaling {total} guests ({remaining} remaining)."
    step2NextReady: string;
    step2NextZero: string;
    step2NextOptions: string; // "Assign options for all guests ({remaining} left)"
    groupReservationTag: string;
    standardReservationTag: string;
    summaryDate: string;
    summaryTime: string;
    summaryGuests: string;
    summaryOptions: string;
    summaryBaseFee: string;
    summaryOptionFee: string;
    summaryTotal: string;
    customerInfoHeading: string;
    repNameLabel: string;
    repNamePlaceholder: string;
    defaultCustomerName: string;
    phoneLabel: string;
    phoneHint: string;
    phoneAria1: string;
    phoneAria2: string;
    phoneAria3: string;
    paymentMethodLabel: string;
    payPayTitle: string;
    payPaySub: string;
    cardTitle: string;
    cardSub: string;
    localPayTitle: string;
    localPaySub: string;
    errSubmitInvalidStep2: string;
    errSubmitMissingFields: string;
    submittingBtn: string;
    submitBtn: string;
  };
  course: {
    badge: string;
    heroPill: string;
    heroTitle: string;
    heroSubtitle: string;
    formTitle: string;
    formSubtitle: string;
    step1Departure: string;
    gpsBtnIdle: string;
    gpsBtnLoading: string;
    gpsNotSupported: string;
    gpsAcquiring: string;
    gpsFound: string; // "Location detected (Nearest: {label} / approx. {dist} km)"
    gpsDenied: string;
    gpsFailed: string;
    presets: {
      miyazaki_airport: { shortLabel: string; description: string };
      nichinan_coast: { shortLabel: string; description: string };
      obi_castle: { shortLabel: string; description: string };
      aburatsu_port: { shortLabel: string; description: string };
      nango_station: { shortLabel: string; description: string };
    };
    step2Duration: string;
    durations: {
      half_day: { label: string; desc: string };
      full_day: { label: string; desc: string };
      night_stay: { label: string; desc: string };
    };
    step3Transport: string;
    transports: {
      car: string;
      bus: string;
      bicycle: string;
    };
    step4Preferences: string;
    preferences: {
      scenic: string;
      historic: string;
      gourmet: string;
      night_stars: string;
      activity: string;
      family: string;
    };
    generateBtn: string;
    curatedHeading: string;
    curatedCount: string;
    curatedViewBtn: string;
    departurePrefix: string;
    copyTitle: string;
    copyBtn: string;
    copiedBtn: string;
    openGoogleMapsRoute: string;
    metricDuration: string;
    metricDistance: string;
    metricTransport: string;
    metricBudget: string;
    approxDistanceKm: string; // "Approx. {km} km"
    timelineHeading: string;
    stayEstPrefix: string; // "Stay: {slot} (approx. {mins} min)"
    groupBookBtn: string;
    bookProceedBtn: string;
    tipsTitle: string;
    tips: [string, string, string];
    curatedCourses: Record<
      | 'course-nichinan-classic-1day'
      | 'course-nichinan-night-stars'
      | 'course-nature-activity-refresh'
      | 'course-half-day-highlights',
      CuratedCourseTranslation
    > & {
      'course-rainy-day-indoor'?: CuratedCourseTranslation;
    };
    dynamic: {
      gpsStartPrefix: string; // "Near Current Location ({label})"
      transferFirst: string; // "From {start}, approx. {mins} min by {mode} ({dist} km)"
      transferNext: string; // "From previous spot, approx. {mins} min by {mode} ({dist} km)"
      modeCar: string;
      modeBus: string;
      modeBike: string;
      prefNames: {
        scenic: string;
        historic: string;
        gourmet: string;
        night_stars: string;
        activity: string;
        family: string;
      };
      durationNames: {
        half_day: string;
        full_day: string;
        night_stay: string;
      };
      transportNames: {
        car: string;
        bus: string;
        bicycle: string;
      };
      defaultTheme: string;
      titleTemplate: string; // "[From {start}] Nichinan {themes} - {duration} ({transport})"
      catchphraseTemplate: string; // "Start from {start} and smoothly visit {spots}!"
      descTemplate: string; // "An auto-planned Nichinan model course tailored to departure \"{start}\" and your preferences, designed efficiently for {transport}."
      approxHoursTemplate: string; // "Approx. {hours} hrs"
      recTransportCar: string;
      recTransportBus: string;
      recTransportBike: string;
    };
    copyTemplate: {
      header: string; // "[Nichinan Model Course] {title}"
      summary: string; // "Duration: {hours} | Distance: ~{km}km | Recommended: {transport}"
      overview: string; // "Overview: {catchphrase}"
      scheduleTitle: string;
      mapUrlLabel: string;
      hashtags: string;
    };
  };
  ticket: {
    bookAnother: string;
    emptyTitle: string;
    emptyDesc: string;
    emptyBtn: string;
    fullscreenBadge: string;
    fullscreenQrAlt: string;
    generating: string;
    ticketNumLabel: string;
    deleteModalTitle: string;
    deleteModalDesc: string;
    deleteConfirmBtn: string;
    cardHeaderSubtitle: string;
    statusUsed: string;
    statusValid: string;
    qrAlt: string;
    qrLoading: string;
    checkedInTitle: string;
    checkedInFallback: string;
    expandQrTitle: string;
    qrUsedHint: string;
    qrPresentHint: string;
    dateLabel: string;
    guestsLabel: string;
    guestsSummary: string; // "{adults} Adults{childrenPart} (Total {total})"
    guestsChildPart: string; // " / {count} Children"
    optionsLabel: string;
    customerLabel: string;
    amountLabel: string;
    staffNoteTitle: string;
    staffNoteDesc: string;
    adminMarkUsedBtn: string;
    deleteTicketBtn: string;
  };
  help: {
    badge: string;
    title: string;
    subtitle: string;
    tabBasics: string;
    tabDayNight: string;
    tabBooking: string;
    tabFaq: string;
    basicsHeading: string;
    basicsSub: string;
    basicsCards: [
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string }
    ];
    dayNightHeading: string;
    dayNightSub: string;
    modeDayTitle: string;
    modeDayTime: string;
    modeDayDesc: string;
    modeSunsetTitle: string;
    modeSunsetTime: string;
    modeSunsetDesc: string;
    modeNightTitle: string;
    modeNightTime: string;
    modeNightDesc: string;
    dayNightTipLabel: string;
    dayNightTipBody: string;
    bookingHeading: string;
    bookingSub: string;
    bookingSteps: [
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string }
    ];
    openBookingBtn: string;
    openTicketsBtn: string;
    faqHeading: string;
    faqSub: string;
    faqs: [
      { q: string; a: string },
      { q: string; a: string },
      { q: string; a: string }
    ];
    footerText: string;
  };
  adminAndScanner: {
    loginChecking: string;
    loginTitle: string;
    loginDesc: string;
    loginPasswordLabel: string;
    loginBtnIdle: string;
    loginBtnLoading: string;
    loginErrEmpty: string;
    loginErrFailed: string;
    loginErrNetwork: string;
    setupTitle: string;
    setupDesc: string;
    setupPasswordLabel: string;
    setupPasswordPlaceholder: string;
    setupConfirmLabel: string;
    setupConfirmPlaceholder: string;
    setupBtnIdle: string;
    setupBtnLoading: string;
    setupErrLength: string;
    setupErrMismatch: string;
    setupErrFailed: string;
    dashTitle: string;
    dashStaffBadge: string;
    dashSubtitle: string;
    dashOpenScanner: string;
    dashLogout: string;
    dashCongestionTitle: string;
    dashCongestionHint: string;
    dashLevelSmooth: string;
    dashLevelModerate: string;
    dashLevelBusy: string;
    dashResTitle: string;
    dashResCounts: string; // "Pending: {valid} / Checked-in: {used}"
    dashSearchPlaceholder: string;
    dashRefreshTitle: string;
    dashStatusValid: string;
    dashStatusUsed: string;
    dashRepPrefix: string;
    dashSlotPrefix: string;
    dashGuestsPrefix: string;
    dashManualCheckIn: string;
    dashCheckedInWithTime: string; // "Checked in ({time})"
    dashDoneWord: string;
    dashToastMarkedUsed: string;
    dashPwTitle: string;
    dashPwHint: string;
    dashPwCurrentLabel: string;
    dashPwNewLabel: string;
    dashPwConfirmLabel: string;
    dashPwCurrentPh: string;
    dashPwNewPh: string;
    dashPwConfirmPh: string;
    dashPwSubmitIdle: string;
    dashPwSubmitLoading: string;
    dashPwErrSession: string;
    dashPwErrCurrentEmpty: string;
    dashPwErrLength: string;
    dashPwErrMismatch: string;
    dashPwErrFailed: string;
    dashPwToastChanged: string;
    scannerBadge: string;
    scannerTitleScan: string;
    scannerTitlePayment: string;
    scannerTitlePaid: string;
    scannerCamUnavailable: string;
    scannerCamDenied: string;
    scannerNotFound: string; // "Ticket not found (scanned: {code})"
    scannerImageFailed: string;
    scannerReticleSuccess: string;
    scannerReticleHint: string;
    scannerCamStarting: string;
    scannerCamIdle: string;
    scannerCamStartBtn: string;
    scannerPhotoUploadBtn: string;
    scannerPhotoInlineBtn: string;
    scannerQuickTitle: string;
    scannerQuickDesc: string;
    scannerQuickBtn: string;
    scannerManualLabel: string;
    scannerManualPlaceholder: string;
    scannerManualBtn: string;
    scannerDemoShortcuts: string;
    scannerDemoGuestSuffix: string;
    scannerUsedBannerTitle: string;
    scannerUsedBannerSub: string; // "Checked in: {time}"
    scannerTodayWord: string;
    scannerSuccessBannerTitle: string;
    scannerSuccessBannerSub: string;
    scannerStatusUsed: string;
    scannerStatusPending: string;
    scannerDetailSpot: string;
    scannerDetailName: string;
    scannerDetailDateTime: string;
    scannerDetailGuests: string;
    scannerDetailOptions: string;
    scannerDetailPayAmount: string;
    scannerSelectPayMethod: string;
    scannerPayPayLabel: string;
    scannerCardLabel: string;
    scannerLocalPayLabel: string;
    scannerReturnToScan: string;
    scannerConfirmPayBtn: string; // "Pay ¥{amount} (Complete Check-in)"
    scannerPaidHeading: string;
    scannerPaidSub: string; // "Please welcome {name} ({total} guests)."
    scannerPaidTicketNum: string;
    scannerPaidSpot: string;
    scannerPaidMethod: string;
    scannerPaidTime: string;
    scannerPaidTotal: string;
    scannerScanNextBtn: string;
    payMethodNames: {
      paypay: string;
      credit_card: string;
      local_pay: string;
    };
  };
  operatingStatus: {
    badges: {
      open: string;
      caution: string;
      closedWeather: string;
      closedHoliday: string;
      closedSeason: string;
      closedHours: string;
      closedManual: string;
      checking: string;
    };
    reasons: {
      openNormal: string;
      open24h: string;
      openIndoorRain: string;
      cautionRain: string;
      cautionWind: string;
      cautionCloudyStars: string;
      cautionOnsenOutdoor: string;
      closedWeatherMarine: string;
      closedWeatherStorm: string;
      closedWeatherValley: string;
      closedWeatherStars: string;
      closedHolidayWed: string;
      closedHolidayWeekday: string;
      closedSeason: string;
      closedHours: string;
      closedManualWeather: string;
      closedManualTemp: string;
      openManual: string;
    };
    weekdays: {
      sun: string;
      mon: string;
      tue: string;
      wed: string;
      thu: string;
      fri: string;
      sat: string;
    };
    seasons: {
      summerBeach: string;
      summerMarine: string;
      strawberry: string;
    };
    switchToOpenDate: string;
    hoursTodayPrefix: string;
    openAllDayText: string;
    filterOpenOnly: string;
    summaryOpenCount: string;
    adminSectionTitle: string;
    adminSectionHint: string;
    adminModes: {
      auto: string;
      force_open: string;
      force_closed_weather: string;
      force_closed_temp: string;
    };
  };
}

export function fmt(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`
  );
}
