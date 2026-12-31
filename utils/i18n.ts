import { LanguageCode } from '../types';

export interface UiStrings {
  appTitle: string;
  editionBadge: string;
  welcomeSubtitle: string;
  modeCompetitive: string;
  modeCompetitiveShort: string;
  modeCompetitiveDesc: string;
  modeTeam: string;
  modeTeamShort: string;
  modeTeamDesc: string;
  modeInfo: string;
  modeInfoShort: string;
  modeInfoDesc: string;
  replayTitle: string;
  replayOnDesc: string;
  replayOffDesc: string;
  replayBadge: string;
  on: string;
  off: string;
  continueJourney: string;
  openGlobe: string;
  darkMode: string;
  lightMode: string;
  darkShort: string;
  lightShort: string;
  // Player / Team Setup
  setupTeamTitle: string;
  setupCompTitle: string;
  setupInfoTitle: string;
  setupTeamSubtitle: string;
  setupCompSubtitle: string;
  setupInfoSubtitle: string;
  numTeams: string;
  teamSingle: string;
  teamPlural: string;
  teamSize: string;
  playersWord: string;
  numTravelers: string;
  travelerPlaceholder: string;
  teamNamePlaceholder: string;
  memberPlaceholder: string;
  spinGlobeBtn: string;
  // Globe HUD
  countriesCelebrated: string;
  teamsBtn: string;
  playersBtn: string;
  leaderboardBtn: string;
  countriesBtn: string;
  resetBtn: string;
  resetConfirm: string;
  doneBadge: string;
  traditionSingle: string;
  traditionPlural: string;
  globeHint: string;
  spinLabel: string;
  centerLabel: string;
  worldPassport: string;
  allRegion: string;
  // Country 3-step view
  globeBack: string;
  whenCelebrated: string;
  stepAbout: string;
  stepPlayTradition: string;
  howPeopleCelebrate: string;
  realLifeTip: string;
  regionalFestivalsTitle: string;
  chooseTradition: string;
  separateTraditions: string;
  signatureTradition: string;
  completedBadge: string;
  backToCountry: string;
  playTraditionBtn: string;
  howWePlay: string;
  competitiveRulesTitle: string;
  teamRulesTitle: string;
  infoRulesTitle: string;
  lockedNotice: string;
  allowReplayBtn: string;
  launchCompetitive: string;
  launchTeam: string;
  celebrateTogether: string;
  traditionComplete: string;
  nextInCountry: string;
  spinNextCountry: string;
  // Leaderboard
  leaderboardTitle: string;
  rankCol: string;
  travelerCol: string;
  countriesScoredCol: string;
  totalScoreCol: string;
  noCountriesYet: string;
  leaderboardFooter: string;
  // Tradition Session
  everyoneTogether: string;
  scoreLabel: string;
  progressLabel: string;
  cameraOnly: string;
  plusEsp32: string;
  arCameraLabel: string;
  classicBgLabel: string;
  finishBtn: string;
  preparingScanner: string;
  nextTurn: string;
  teamPrefix: string;
  areYouReady: string;
  stepUpTogether: string;
  cameraLabel: string;
  noCamerasDetected: string;
  rescanBtn: string;
  cameraOnlyFull: string;
  cameraEsp32Full: string;
  startTraditionBtn: string;
  cameraErrorText: string;
  // Turn Eating
  turnPickPrefix: string;
  pickYourPiece: string;
  openCloseMouthTitle: string;
  bitesEaten: string;
  mouthOpenCloseNow: string;
  openMouthWide: string;
  mouthSensor: string;
  chompBite: string;
  foundTreasurePrefix: string;
  speedBonusResults: string;
  saveScoresBtn: string;
  finishTraditionBtn: string;
  newYearFortune: string;
  clickPieceHint: string;
  // Settings menu
  settingsBtn: string;
  settingsTitle: string;
  languageLabel: string;
  themeLabel: string;
  kidsModeTitle: string;
  kidsModeOnDesc: string;
  kidsModeOffDesc: string;
  kidsModeBadge: string;
  showTryItTitle: string;
  showTryItDesc: string;
  hardwareLabel: string;
  pointerKbTitle: string;
  pointerKbOnDesc: string;
  pointerKbOffDesc: string;
  cameraBgLabel: string;
  closeBtn: string;
  // Canvas
  leftHandsZone: string;
  rightHandsZone: string;
  holdPoseScanning: string;
  bodyDetectedMatch: string;
  stepBackPose: string;
  waitWarningChime: string;
  bellStrokeEat: string;
  stopAncestorPlate: string;
  luckyBitePrompt: string;
  danceOgoh: string;
  freezeNyepi: string;
}

export const UI_STRINGS: Record<LanguageCode, UiStrings> = {
  en: {
    appTitle: 'New Year Around the World',
    editionBadge: 'INTERACTIVE 3D GLOBE EDITION',
    welcomeSubtitle:
      'Spin the 3D globe, discover how and when 34 countries celebrate New Year, and play their real traditions using your camera (with or without ESP32)!',
    modeCompetitive: 'Competitive',
    modeCompetitiveShort: 'Competitive',
    modeCompetitiveDesc:
      'Solo participants compete turn-by-turn for speed points & bonus coin prizes on the Leaderboard.',
    modeTeam: 'Team Co-op (2–3)',
    modeTeamShort: 'Team (2–3)',
    modeTeamDesc:
      'Form teams of 2–3 max players! Act together simultaneously with 4 hands, poses & ESP32 teamwork.',
    modeInfo: 'Collaborative / Info',
    modeInfoShort: 'Info / Fun',
    modeInfoDesc:
      'No leaderboard, no timer, no points — explore traditions together for pure fun & lucky New Year fortunes.',
    replayTitle: 'Allow Reopening Completed Countries',
    replayOnDesc: 'ON — You can explore or replay any country as many times as you want.',
    replayOffDesc: 'OFF — Completed traditions lock once finished.',
    replayBadge: 'Replay',
    on: 'ON',
    off: 'OFF',
    continueJourney: 'Continue World Journey',
    openGlobe: 'Open the 3D Globe',
    darkMode: 'Dark Mode',
    lightMode: 'Light Mode',
    darkShort: 'Dark',
    lightShort: 'Light',
    setupTeamTitle: 'Build Your Co-op Teams (2–3 Max per Team)',
    setupCompTitle: 'Who Is Competing?',
    setupInfoTitle: 'Who Is Celebrating Together?',
    setupTeamSubtitle:
      'Each team has 2–3 players who act together on multi-hand, full-body, and ESP32 traditions!',
    setupCompSubtitle: 'Scores and bonus prizes will be tracked on the World Leaderboard.',
    setupInfoSubtitle:
      'Names are used for turn-by-turn traditions (like finding the lucky coin) — no scores!',
    numTeams: 'Number of Teams',
    teamSingle: 'Team',
    teamPlural: 'Teams',
    teamSize: 'Size:',
    playersWord: 'Players',
    numTravelers: 'Number of Travelers',
    travelerPlaceholder: 'Traveler',
    teamNamePlaceholder: 'Team',
    memberPlaceholder: 'Member',
    spinGlobeBtn: 'Spin the 3D Globe',
    countriesCelebrated: 'Countries Celebrated',
    teamsBtn: 'Teams',
    playersBtn: 'Players',
    leaderboardBtn: 'Leaderboard',
    countriesBtn: 'Countries',
    resetBtn: 'Reset',
    resetConfirm: 'Reset all travelers, scores, and visited countries?',
    doneBadge: 'Done',
    traditionSingle: 'tradition',
    traditionPlural: 'traditions',
    globeHint: 'Swipe globe to spin · Scroll to zoom into Europe/Asia · Click any pin',
    spinLabel: 'Spin',
    centerLabel: 'Center',
    worldPassport: 'World Passport',
    allRegion: 'All',
    globeBack: 'Globe',
    whenCelebrated: 'When',
    stepAbout: '1. About',
    stepPlayTradition: '2. Play Tradition',
    howPeopleCelebrate: 'How People Celebrate New Year in',
    realLifeTip: 'Try It Yourself',
    regionalFestivalsTitle: 'Regional New Year Festivals Across India',
    chooseTradition: 'Choose a Tradition',
    separateTraditions: 'Separate Traditions',
    signatureTradition: 'Signature New Year Tradition',
    completedBadge: 'Completed',
    backToCountry: 'Back to',
    playTraditionBtn: 'Play Tradition →',
    howWePlay: 'How We Play',
    competitiveRulesTitle: 'Competitive Mode Rules',
    teamRulesTitle: 'Team Co-op Mode (2–3 Players Act Together!)',
    infoRulesTitle: 'Collaborative / Info Mode (No Points · Just Fun!)',
    lockedNotice: 'This tradition is already completed. Enable Replay: ON to play it again.',
    allowReplayBtn: 'Allow Replay',
    launchCompetitive: 'Launch Competitive Tradition!',
    launchTeam: 'Launch Team Co-op Tradition!',
    celebrateTogether: 'Celebrate Together!',
    traditionComplete: 'Tradition Complete!',
    nextInCountry: 'Next in',
    spinNextCountry: 'Spin the Globe for Next Country',
    leaderboardTitle: 'World Travelers Leaderboard',
    rankCol: 'Rank',
    travelerCol: 'Traveler',
    countriesScoredCol: 'Countries Scored',
    totalScoreCol: 'Total Score',
    noCountriesYet: 'No countries yet',
    leaderboardFooter:
      'Explore all 34 countries on the 3D Globe to earn speed points & tradition bonuses!',
    everyoneTogether: 'Everyone Together',
    scoreLabel: 'Score',
    progressLabel: 'Progress',
    cameraOnly: 'Camera Only',
    plusEsp32: '+ ESP32',
    arCameraLabel: 'AR Cam',
    classicBgLabel: 'Classic',
    finishBtn: 'Finish',
    preparingScanner: 'Preparing Tradition Scanner...',
    nextTurn: 'Next Turn!',
    teamPrefix: 'Team:',
    areYouReady: 'Are You Ready?',
    stepUpTogether: 'Step up together:',
    cameraLabel: 'Camera:',
    noCamerasDetected: 'No cameras detected',
    rescanBtn: 'Rescan',
    cameraOnlyFull: '📷 Camera Only (No ESP32)',
    cameraEsp32Full: '📡 Camera + ESP32 Relic',
    startTraditionBtn: 'START TRADITION',
    cameraErrorText: 'Camera unavailable — allow camera access or pick another device.',
    turnPickPrefix: 'Turn — Pick Your',
    pickYourPiece: 'Pick Your Piece!',
    openCloseMouthTitle: 'Open & Close Your Mouth to Eat!',
    bitesEaten: 'Bites Eaten',
    mouthOpenCloseNow: '😮 MOUTH OPEN — NOW CLOSE TO CHEW!',
    openMouthWide: 'OPEN MOUTH WIDE 😮',
    mouthSensor: 'Camera Mouth Sensor',
    chompBite: 'Chomp Bite!',
    foundTreasurePrefix: 'Found the',
    speedBonusResults: 'Speed + Bonus Results',
    saveScoresBtn: 'Save Scores to Leaderboard →',
    finishTraditionBtn: 'Finish Tradition →',
    newYearFortune: 'New Year Fortune',
    clickPieceHint: 'Click any piece (or press Arrow keys + Space)',
    settingsBtn: 'Settings',
    settingsTitle: 'Game Settings',
    languageLabel: 'Language',
    themeLabel: 'Appearance',
    kidsModeTitle: 'Kids & Teens Mode (Ages 11–14)',
    kidsModeOnDesc: 'ON — Engaging explanations, fun facts & clear term breakdowns.',
    kidsModeOffDesc: 'OFF — Full encyclopedia-style cultural details.',
    kidsModeBadge: 'Kids & Teens Guide',
    showTryItTitle: 'Show "Try It Yourself" Tips',
    showTryItDesc: 'Display real-life DIY celebration ideas on each country page.',
    hardwareLabel: 'Controls Hardware',
    pointerKbTitle: 'Mouse, Touchpad & Keyboard Input',
    pointerKbOnDesc:
      'ON — Mouse cursor, touchpad & keyboard can control games alongside or instead of camera.',
    pointerKbOffDesc:
      'OFF — Strictly Camera only! Cursor movement and keyboard are never used as game input.',
    cameraBgLabel: 'Game Background',
    closeBtn: 'Done',
    leftHandsZone: 'LEFT HANDS ZONE (P1)',
    rightHandsZone: 'RIGHT HANDS ZONE (P2 / TEAM)',
    holdPoseScanning: 'HOLD POSE! Scanning',
    bodyDetectedMatch: 'Body detected — match the pose!',
    stepBackPose: 'Step back slightly so camera sees your shoulders & arms!',
    waitWarningChime: "WAIT! Warning Chime — Don't eat yet!",
    bellStrokeEat: 'BELL STROKE — EAT GRAPE!',
    stopAncestorPlate: 'STOP! Leave the Ancestor Plate Untouched!',
    luckyBitePrompt: 'Lucky Bite — Open & Close Mouth',
    danceOgoh: 'OGOH-OGOH EVE — DANCE & WAVE!',
    freezeNyepi: 'NYEPI SILENCE — FREEZE 100% STILL!',
  },
  ru: {
    appTitle: 'Новый год вокруг света',
    editionBadge: 'ИНТЕРАКТИВНЫЙ 3D-ГЛОБУС',
    welcomeSubtitle:
      'Вращайте 3D-глобус, узнавайте, как и когда 34 страны встречают Новый год, и участвуйте в их традициях с камерой (с ESP32 или без него)!',
    modeCompetitive: 'Соревнование',
    modeCompetitiveShort: 'Соревн.',
    modeCompetitiveDesc:
      'Участники соревнуются по очереди за очки скорости и бонусные призы в таблице лидеров.',
    modeTeam: 'Команды (2–3 чел.)',
    modeTeamShort: 'Команды',
    modeTeamDesc:
      'Соберите команды по 2–3 человека! Действуйте вместе в 4 руки, в позах и с ESP32.',
    modeInfo: 'Совместный / Инфо',
    modeInfoShort: 'Инфо / Фан',
    modeInfoDesc:
      'Без таблицы лидеров, таймера и очков — исследуйте традиции вместе ради радости и добрых пожеланий.',
    replayTitle: 'Разрешить повторное открытие пройденных стран',
    replayOnDesc: 'ВКЛ — Можно открывать и проходить любую страну сколько угодно раз.',
    replayOffDesc: 'ВЫКЛ — Пройденные традиции отмечаются выполненными и блокируются.',
    replayBadge: 'Повтор',
    on: 'ВКЛ',
    off: 'ВЫКЛ',
    continueJourney: 'Продолжить путешествие',
    openGlobe: 'Открыть 3D-глобус',
    darkMode: 'Тёмная тема',
    lightMode: 'Светлая тема',
    darkShort: 'Тёмная',
    lightShort: 'Светлая',
    setupTeamTitle: 'Соберите команды (2–3 человека)',
    setupCompTitle: 'Кто участвует в соревновании?',
    setupInfoTitle: 'Кто празднует вместе?',
    setupTeamSubtitle:
      'В каждой команде 2–3 игрока — они действуют одновременно в заданиях на 4 руки, позы и ESP32!',
    setupCompSubtitle: 'Очки и бонусы за монетки будут сохраняться в таблице лидеров.',
    setupInfoSubtitle:
      'Имена нужны для очерёдности в традициях (например, кто найдёт счастливую монетку) — без очков!',
    numTeams: 'Количество команд',
    teamSingle: 'Команда',
    teamPlural: 'Команды',
    teamSize: 'Состав:',
    playersWord: 'Игрока',
    numTravelers: 'Количество участников',
    travelerPlaceholder: 'Путешественник',
    teamNamePlaceholder: 'Команда',
    memberPlaceholder: 'Участник',
    spinGlobeBtn: 'Крутить 3D-глобус',
    countriesCelebrated: 'стран пройдено',
    teamsBtn: 'Команды',
    playersBtn: 'Игроки',
    leaderboardBtn: 'Лидеры',
    countriesBtn: 'Страны',
    resetBtn: 'Сброс',
    resetConfirm: 'Сбросить всех участников, очки и пройденные страны?',
    doneBadge: 'Готово',
    traditionSingle: 'традиция',
    traditionPlural: 'традиции',
    globeHint: 'Свайпайте глобус · Колесо мыши — приблизить Европу/Азию · Нажмите на метку',
    spinLabel: 'Вращ.',
    centerLabel: 'Центр',
    worldPassport: 'Паспорт мира',
    allRegion: 'Все',
    globeBack: 'Глобус',
    whenCelebrated: 'Когда',
    stepAbout: '1. О стране:',
    stepPlayTradition: '2. Играть',
    howPeopleCelebrate: 'Как встречают Новый год в стране:',
    realLifeTip: 'Попробуйте сами',
    regionalFestivalsTitle: 'Региональные новогодние фестивали Индии',
    chooseTradition: 'Выберите традицию',
    separateTraditions: 'отдельные традиции',
    signatureTradition: 'Главная новогодняя традиция',
    completedBadge: 'Пройдено',
    backToCountry: 'Назад:',
    playTraditionBtn: 'К правилам игры →',
    howWePlay: 'Как мы играем',
    competitiveRulesTitle: 'Правила соревновательного режима',
    teamRulesTitle: 'Командный режим (2–3 игрока действуют вместе!)',
    infoRulesTitle: 'Совместный / Инфо режим (без очков — просто веселье!)',
    lockedNotice: 'Эта традиция уже пройдена. Включите «Повтор: ВКЛ», чтобы сыграть снова.',
    allowReplayBtn: 'Разрешить повтор',
    launchCompetitive: 'Запустить соревнование!',
    launchTeam: 'Запустить командную игру!',
    celebrateTogether: 'Отпраздновать вместе!',
    traditionComplete: 'Традиция завершена!',
    nextInCountry: 'Далее в стране',
    spinNextCountry: 'Крутить глобус к следующей стране',
    leaderboardTitle: 'Таблица лидеров путешественников',
    rankCol: 'Место',
    travelerCol: 'Участник / Команда',
    countriesScoredCol: 'Пройденные страны',
    totalScoreCol: 'Всего очков',
    noCountriesYet: 'Пока нет пройденных стран',
    leaderboardFooter:
      'Исследуйте все 34 страны на 3D-глобусе, зарабатывая очки скорости и бонусы!',
    everyoneTogether: 'Все вместе',
    scoreLabel: 'Очки',
    progressLabel: 'Прогресс',
    cameraOnly: 'Только камера',
    plusEsp32: '+ ESP32',
    arCameraLabel: 'AR Камера',
    classicBgLabel: 'Классика',
    finishBtn: 'Завершить',
    preparingScanner: 'Запуск сканера традиции...',
    nextTurn: 'Следующий ход!',
    teamPrefix: 'Команда:',
    areYouReady: 'Вы готовы?',
    stepUpTogether: 'Выходите вместе:',
    cameraLabel: 'Камера:',
    noCamerasDetected: 'Камеры не найдены',
    rescanBtn: 'Обновить',
    cameraOnlyFull: '📷 Только камера (без ESP32)',
    cameraEsp32Full: '📡 Камера + ESP32 Реликвия',
    startTraditionBtn: 'НАЧАТЬ ТРАДИЦИЮ',
    cameraErrorText: 'Камера недоступна — разрешите доступ или выберите другое устройство.',
    turnPickPrefix: 'Ход — выберите',
    pickYourPiece: 'Выберите кусочек!',
    openCloseMouthTitle: 'Открывайте и закрывайте рот, чтобы съесть!',
    bitesEaten: 'Укусов сделано',
    mouthOpenCloseNow: '😮 РОТ ОТКРЫТ — ЗАКРОЙТЕ, ЧТОБЫ ПРОЖЕВАТЬ!',
    openMouthWide: 'ОТКРОЙТЕ РОТ ШИРЕ 😮',
    mouthSensor: 'Датчик рта (камера)',
    chompBite: 'Откусить!',
    foundTreasurePrefix: 'нашёл(а)',
    speedBonusResults: 'Итоги скорости и бонусов',
    saveScoresBtn: 'Сохранить в таблицу лидеров →',
    finishTraditionBtn: 'Завершить традицию →',
    newYearFortune: 'Новогоднее предсказание',
    clickPieceHint: 'Нажмите на кусочек (или стрелки + Пробел)',
    settingsBtn: 'Настройки',
    settingsTitle: 'Настройки игры',
    languageLabel: 'Язык',
    themeLabel: 'Тема оформления',
    kidsModeTitle: 'Режим для подростков (11–14 лет)',
    kidsModeOnDesc: 'ВКЛ — Живые истории, интересные факты и понятные объяснения терминов.',
    kidsModeOffDesc: 'ВЫКЛ — Полные энциклопедические тексты.',
    kidsModeBadge: 'Гид для подростков',
    showTryItTitle: 'Показывать «Попробуйте сами»',
    showTryItDesc: 'Отображать советы, как повторить традицию в реальной жизни.',
    hardwareLabel: 'Управление (камера / ESP32)',
    pointerKbTitle: 'Мышь, тачпад и клавиатура',
    pointerKbOnDesc:
      'ВКЛ — Курсор мыши, тачпад и клавиатура работают вместе с камерой или вместо неё.',
    pointerKbOffDesc:
      'ВЫКЛ — Строго только камера! Движение курсора и клавиатура полностью отключены в играх.',
    cameraBgLabel: 'Фон во время игры',
    closeBtn: 'Готово',
    leftHandsZone: 'ЛЕВАЯ ЗОНА РУК (ИГРОК 1)',
    rightHandsZone: 'ПРАВАЯ ЗОНА РУК (ИГРОК 2 / КОМАНДА)',
    holdPoseScanning: 'ДЕРЖИТЕ ПОЗУ! Сканирование',
    bodyDetectedMatch: 'Тело в кадре — повторите позу!',
    stepBackPose: 'Отойдите чуть назад, чтобы были видны плечи и руки!',
    waitWarningChime: 'ЖДИТЕ! Предупредительный бой — рано есть!',
    bellStrokeEat: 'УДАР КУРАНТОВ — ЕШЬТЕ ВИНОГРАДИНУ!',
    stopAncestorPlate: 'СТОП! Оставьте тарелку для предков нетронутой!',
    luckyBitePrompt: 'Счастливый укус — открывайте и закрывайте рот',
    danceOgoh: 'КАНУН ОГО-ОГО — ТАНЦУЙТЕ И МАШИТЕ!',
    freezeNyepi: 'ТИШИНА НЬЕПИ — ЗАМРИТЕ НА 100%!',
  },
};
