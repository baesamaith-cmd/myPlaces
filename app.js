import { buildTransitIndex, findDirectTransitPlaces, buildDirectTransitGrid } from './transit-utils.js?v=6';
import { mountShadcnButtons, unmountShadcnButtons, mountShadcnCard, unmountShadcnCards, mountShadcnFields, mountShadcnCheckbox, updateShadcnCheckboxLabel } from './assets/shadcn-entry.js?v=2';
import { filterPlacesByTravelTime, loadTravelTimeGrid, travelTimeContours } from './travel-time-grid.js?v=4';
import { fetchOneMapRoute } from './onemap-route.js';
import { formatDistance, filterPlacesWithinRadius, getBoundsForRadius } from './geo-utils.js';
import { buildPlaceRecord, parseRestaurantFields } from './parser.js';
import {
  buildSupabaseRows,
  hydratePlacesFromRows,
  isBlockedPlaceId,
  normalizePlaceTimestamps,
} from './cloud-sync.js';
import { buildPlaceActionLinks } from './map-links.js';
import { buildCandidateFromPlace, findDuplicatePlace, formatPlaceReason, upsertUserPlace } from './user-place-utils.js';

mountShadcnButtons(document);
mountShadcnFields();
mountShadcnCheckbox();

function setButtonText(button, text) {
  const label = button.querySelector('.shadcn-text');
  if (label) label.textContent = text;
  else button.textContent = text;
  button.setAttribute('aria-label', text);
}

function setButtonKey(button, key) {
  button.dataset.i18nKey = key;
  if (button.dataset.i18nAriaLabel) button.dataset.i18nAriaLabel = key;
}

const STORAGE_KEY = 'myPlaces.userPlaces.v1';
const LANGUAGE_STORAGE_KEY = 'myPlaces.uiLanguage.v1';
const DEFAULT_CENTER = [1.3521, 103.8198];
const DEFAULT_ZOOM = 12;
const TRAVEL_COLORS = ['#72b87b', '#f0c45f', '#e98c86', '#82b9cf', '#a78bc2', '#c18e76'];
const restaurantIcon = L.divIcon({ className: 'restaurant-map-marker', html: '<span class="restaurant-pin" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 3v6a3 3 0 0 0 6 0V3M9 3v18M18 3v18M18 3c-3 2-3 7-3 9h3"/></svg></span>', iconSize: [32, 40], iconAnchor: [16, 38] });

const translations = {
  ko: {
    transit40: '40분 이내', quickTravelTime: '이동시간', quickRadius: '검색 반경',
    entryDescription: '기억하고 싶은 맛집을 모으고, 지금 갈 수 있는 곳을 찾아보세요.',
    filterKicker: '장소 찾기', filterHeading: '어디로 가볼까요?', filterDescription: '거리나 이동시간으로 지금 가기 좋은 곳을 찾아보세요.',
    filterTravel: '이동 시간 · 환승 포함', travel60: '60분 이내', travel90: '90분 이내',
    travelEstimateNote: '평일 오전 9시 출발 기준 추정치입니다. 약 500m 격자와 비공식 운행 모형을 사용하며 실시간 운행은 반영하지 않습니다. 경계 부근에서는 실제 도달 가능한 장소도 제외될 수 있습니다. 데이터 요청 시 출발지의 대략적인 격자 구간이 호스트에 전달됩니다.',
    travelAreaSummary: '환승 포함 약 {minutes}분 이내 · 평일 오전 9시 추정 · 약 500m 격자',
    travelPlaceMinutes: '약 {minutes}분', travelDataError: '이동시간 데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    travelOriginError: '이 위치의 이동시간 데이터가 없습니다. 싱가포르 내 다른 출발지를 선택해 주세요.',
    travelEmpty: '이동시간 안에 일치하는 장소가 없습니다', travelEmptyBody: '시간을 늘리거나 다른 출발지를 선택해 주세요.',
    skipToContent: '본문 바로가기', pageTitle: 'myPlaces — 싱가포르 맛집 지도',
    filterModeLabel: '검색 조건', originModeLabel: '출발지', originArea: '기준 지역', maxTravelTime: '최대 이동시간', excludeClosed: '폐업·임시휴업 제외', entryTitle: '좋아하는 맛집을 한곳에', enterBrowse: '등록된 장소 보기', enterRegister: '내 장소 등록하기', backToEntry: '← 뒤로', switchBrowse: '등록된 장소 보기', switchRegister: '내 장소 등록하기', filterAll: '전체 · 키워드', filterRadius: '거리 반경', filterTransit: '환승 없는 직통', originGps: '내 현재 위치', originHub: '지역 · 지도 기준', hubTanjong: '탄종파가 · 차이나타운', hubOrchard: '오차드', hubBugis: '부기스', hubMarina: '마리나베이', hubPaya: '파야레바', hubAng: '앙모키오', hubJurong: '주롱 이스트', hubMap: '현재 지도 중심', applyBrowse: '필터 적용해서 지도 보기', showAll: '전체 장소 바로 보기', collapseResults: '지도 닫기', browseLoading: '위치와 데이터를 확인 중…', browseError: '위치를 확인할 수 없습니다. 지역 · 지도 기준으로 전환하거나 다시 시도해 주세요.', browseTransitError: '교통 데이터를 불러올 수 없습니다. 다시 시도해 주세요.',
    heroChip: '싱가포르 맛집 지도',
    heroTitle: '맛집 캡처를 지도에 바로 저장하기',
    heroSubtitle: '스크린샷 업로드 → 글자 인식 → 주소 확인 → 저장',
    stepFlowAriaLabel: '맛집 저장 4단계',
    step1Title: '1. 이미지 업로드',
    step1Action: '1. 이미지 업로드',
    step2Title: '2. OCR',
    step2Action: '2. OCR 실행',
    step3Title: '3. 주소 확인',
    step3Action: '3. 주소 확인',
    step4Title: '4. 저장',
    step4Action: '4. 저장하기',
    step4ActionEdit: '수정 저장',
    selectedFileNone: '먼저 스크린샷 1장을 올려주세요.',
    selectedFileChosen: '선택된 파일: {fileName}',
    step2Kicker: '2단계',
    step2Body: '스크린샷을 고른 뒤 OCR 실행을 눌러 글자를 읽어오세요.',
    step3Kicker: '3단계',
    step4Kicker: '4단계',
    stepActionHint: '큰 버튼을 하나씩 누르면 다음 단계가 열립니다.',
    parsedNameLabel: '가게 이름',
    parsedNamePlaceholder: '예: JJ Sarawak Noodle',
    parsedAddressLabel: '주소',
    parsedAddressPlaceholder: '예: 3 Yung Sheng Rd, 03-127, Singapore 618499',
    parsedRatingLabel: '평점 (선택)',
    parsedRatingPlaceholder: '예: 4.2',
    searchPlaces: '장소 검색',
    sortPlaces: '정렬',
    sortDefault: '기본순',
    sortRating: '평점 높은순',
    sortReviews: '리뷰 많은순',
    transitTitle: '환승 0회 직통 (싱가포르 버스·MRT)', transitLocate: '내 위치 직통', transitCenter: '지도 중심 직통', transitMode: '교통 수단', transitTime: '이동 시간', transitAll: '전체', transitBus: '버스', transitRail: 'MRT·LRT', transit15: '15분 이내', transit20: '20분 이내', transit30: '30분 이내', transit45: '45분 이내', transitUnlimited: '전체 직통', sortDuration: '이동시간 짧은순', transitLoading: '교통 데이터와 위치를 확인 중…', transitError: '위치 또는 교통 데이터를 확인할 수 없습니다. 지도 중심 직통을 이용하거나 다시 시도해 주세요.', transitActive: '환승 없는 직통 · {count}개', transitEmpty: '조건에 맞는 직통 맛집이 없습니다', transitEmptyBody: '시간을 늘리거나 다른 출발지를 선택해 보세요.', transitBadge: '{icon} {line}{suffix} 직통 · 약 {minutes}분 ({stops}정거장 · 도보 직선거리 {walk}m)', transitHint: '{board} 승차 → {alight} 하차', transitAltLines: '다른 직통: {lines}',
    sortDistance: '거리 가까운순', nearbyLocate: '내 위치 주변', nearbyCenter: '지도 중심 주변', nearbyClear: '해제', nearbyRadius: '검색 반경',
    nearbyLoading: '위치 확인 중…',
    nearbyGps: '현재 위치 기준 반경 {radius} · {count}개',
    nearbyCenterActive: '선택한 출발지 기준 반경 {radius} · {count}개',
    nearbyUnsupported: '위치를 사용할 수 없습니다. 지도 중심 주변을 이용해 주세요.', nearbyDenied: '위치 권한이 거부되었습니다. 지도 중심 주변을 이용해 주세요.', nearbyTimeout: '위치 확인 시간이 초과되었습니다. 지도 중심 주변을 이용해 주세요.', nearbyUnavailable: '위치를 확인할 수 없습니다. 지도 중심 주변을 이용해 주세요.',
    nearbyEmpty: '반경 안에 일치하는 장소가 없습니다', nearbyEmptyBody: '반경을 늘리거나 검색어를 바꿔보세요.',
    noSearchResults: '검색 결과가 없습니다',
    noSearchResultsBody: '다른 검색어로 다시 찾아보거나 검색어를 지워보세요.',
    parsedReasonLabel: '저장하는 이유',
    parsedReasonPlaceholder: '예: 면이 쫄깃하고 가격이 좋아서 다시 가고 싶음',
    candidateSectionTitle: '위치 후보',
    candidateHelper: '지오코딩 결과',
    candidateListEmpty: '아직 위치 후보가 없습니다.',
    candidateListNotFound: '위치 후보를 찾지 못했습니다. 주소를 수정한 뒤 다시 시도해보세요.',
    candidateLabel: '후보 {index}',
    editModeHintNew: '새 장소 저장 모드입니다.',
    editModeHintEditing: '저장된 장소를 수정 중입니다. 필요하면 제목/주소를 바꾸고 다시 저장하세요.',
    cancelEditButton: '4-1. 수정 취소',
    sharedCloudKicker: '공용 클라우드',
    sharedStorageTitle: '무료 Supabase 공용 저장소',
    syncNowButton: '공용 저장소 새로고침',
    syncStatusConfigHint: 'config.js에 Supabase 정보를 넣으면 여러 사람이 같은 맛집 목록을 함께 볼 수 있어요.',
    syncStatusConfigHintDetailed: 'config.js에 Supabase URL과 anon key를 넣으면 여러 사람이 함께 쓰는 공용 저장소를 켤 수 있어요.',
    syncStatusRunning: '공용 저장소와 동기화 중… 다른 사람이 저장한 장소를 합치고 있어요.',
    syncStatusSuccess: '공용 저장소 동기화 완료. 현재 {count}개 장소가 함께 공유되고 있어요.',
    syncStatusError: '공용 저장소 동기화 실패: {message}',
    syncStatusConnected: '공용 저장소에 연결했어요. 페이지를 열면 자동으로 최신 목록을 받아옵니다.',
    syncStatusClientError: 'Supabase 클라이언트를 만들지 못했습니다.',
    syncStatusInitError: '공용 저장소 초기화에 실패했어요. README의 Supabase 설정을 다시 확인해주세요.',
    collectionKicker: '모음',
    savedPlacesTitle: '식당 목록',
    placeCount: '{count}개',
    placeActionEdit: '수정하기',
    placeActionView: '구글맵에서 보기',
    placeActionDirections: '길찾기',
    placeAddressMissing: '주소 정보 없음',
    placeReasonMissing: '저장 이유 없음',
    emptyPlacesTitle: '아직 저장된 장소가 없습니다',
    emptyPlacesBody: 'OCR로 새 맛집을 추가하면 이 리스트와 지도에 바로 나타납니다.',
    buildDescriptionAddressPrefix: '주소: {address}',
    previewPlaceFallback: '미리보기 장소',
    candidateSearchInProgress: '주소 후보를 확인하는 중…',
    candidateSearchSuccess: '위치 후보를 찾았어요. 맞는 곳을 탭한 뒤 4단계에서 저장하세요.',
    candidateSearchNeedInput: '먼저 OCR을 실행하거나 이름/주소를 입력해주세요.',
    candidateSearchNoResult: '후보를 찾지 못했습니다. 주소나 이름을 조금 더 구체적으로 수정해보세요.',
    candidateSearchError: '주소 확인 실패: {message}',
    candidateSearchProviderError: 'Photon 지오코딩 실패: {status}',
    ocrMissingFile: '먼저 스크린샷 1장을 올려주세요.',
    ocrStatusIdle: '스크린샷을 올린 뒤 2단계 OCR 실행을 눌러주세요.',
    ocrRunning: 'OCR 실행 중… 이미지에서 텍스트를 읽고 있어요. 첫 실행은 10~30초 정도 걸릴 수 있어요.',
    ocrSuccess: 'OCR이 끝났어요. 내용이 맞는지 보고 3단계 주소 확인을 눌러주세요.',
    ocrError: 'OCR 실패: {message}',
    tesseractLoadError: 'Tesseract.js를 불러오지 못했습니다.',
    supabaseLoadError: 'Supabase SDK를 불러오지 못했습니다.',
    cloudFetchError: '공용 저장소를 불러오지 못했습니다: {message}',
    cloudPushError: '공용 저장소 저장에 실패했습니다: {message}',
    saveNeedsName: '저장하려면 가게 이름이 필요합니다.',
    saveNeedsCandidate: '지도 아래 위치 후보 카드에서 맞는 장소를 먼저 탭해주세요.',
    duplicatePlace: "이미 저장된 장소예요: '{name}'. 기존 항목을 수정해주세요.",
    saveSuccessNew: "'{name}' 저장 완료. 이 기기와 공용 목록에 반영할게요.",
    saveSuccessEdit: "'{name}' 수정 완료. 공용 목록에 반영할 준비가 됐어요.",
    editModeStarted: "'{name}' 수정 모드입니다. 필드를 바꾸고 다시 저장하세요.",
    editModeClosed: '수정 모드를 종료했어요. 새 장소를 저장하거나 다른 장소를 다시 선택할 수 있어요.',
    initialDataError: '초기 데이터를 불러오지 못했습니다.',
    localDataInitError: '로컬 데이터 초기화가 먼저 실패했어요.',
    dataLoadFailed: '데이터를 불러오지 못했습니다.',
    liveMapKicker: '실시간 지도',
    mapPanelTitle: '싱가포르 맛집 보기',
    mapBadgeOcr: 'OCR 가져오기',
    mapBadgeAddress: '주소 확인',
    mapAriaLabel: '맛집 지도',
    languageToggleToEnglish: 'English',
    languageToggleToKorean: '한국어',
    languageToggleAriaLabel: '한/영 전환',
  },
  en: {
    transit40: 'Within 40 min', quickTravelTime: 'Travel time', quickRadius: 'Search radius',
    entryDescription: 'Save the places you love and find somewhere to go next.',
    filterKicker: 'DISCOVER', filterHeading: 'Where to next?', filterDescription: 'Find a place by distance or travel time.',
    filterTravel: 'Travel time · transfers', travel60: 'Within 60 min', travel90: 'Within 90 min',
    travelEstimateNote: 'Estimated for a 9 am weekday departure using an approximately 500 m grid and an unofficial service model; live service is not included. Reachable places near the cutoff may be omitted. The data host receives the approximate origin grid range.',
    travelAreaSummary: 'About {minutes} min incl. transfers · weekday 9 am estimate · ~500 m grid',
    travelPlaceMinutes: 'About {minutes} min', travelDataError: 'Could not load travel-time data. Please try again.',
    travelOriginError: 'No travel-time data is available for this location. Choose another origin in Singapore.',
    travelEmpty: 'No places match this travel time', travelEmptyBody: 'Increase the time limit or choose another origin.',
    skipToContent: 'Skip to main content', pageTitle: 'myPlaces — Singapore Food Map',
    filterModeLabel: 'Search mode', originModeLabel: 'Starting point', originArea: 'Origin area', maxTravelTime: 'Maximum travel time', excludeClosed: 'Exclude closed places', entryTitle: 'Your favourite places, together', enterBrowse: 'Browse saved places', enterRegister: 'Register a place', backToEntry: '← Back', switchBrowse: 'Browse saved places', switchRegister: 'Register a place', filterAll: 'All · Keyword', filterRadius: 'Distance radius', filterTransit: 'Direct transit', originGps: 'My location', originHub: 'Area / Map', hubTanjong: 'Tanjong Pagar', hubOrchard: 'Orchard', hubBugis: 'Bugis', hubMarina: 'Marina Bay', hubPaya: 'Paya Lebar', hubAng: 'Ang Mo Kio', hubJurong: 'Jurong East', hubMap: 'Map center', applyBrowse: 'Apply & update map', showAll: 'Show all places', collapseResults: 'Close map', browseLoading: 'Checking location and data…', browseError: 'Location unavailable. Switch to Area / Map or try again.', browseTransitError: 'Could not load transit data. Please try again.',
    heroChip: 'Singapore Food Map',
    heroTitle: 'Save screenshot finds to your map',
    heroSubtitle: 'Upload a screenshot → read the text → check the address → save',
    stepFlowAriaLabel: '4-step place save flow',
    step1Title: '1. Image Upload',
    step1Action: '1. Image Upload',
    step2Title: '2. OCR',
    step2Action: '2. Run OCR',
    step3Title: '3. Check Address',
    step3Action: '3. Check Address',
    step4Title: '4. Save',
    step4Action: '4. Save Place',
    step4ActionEdit: 'Save Changes',
    selectedFileNone: 'Start by uploading one screenshot.',
    selectedFileChosen: 'Selected file: {fileName}',
    step2Kicker: 'Step 2',
    step2Body: 'After picking a screenshot, tap Run OCR to read the text.',
    step3Kicker: 'Step 3',
    step4Kicker: 'Step 4',
    stepActionHint: 'Tap one large button at a time to open the next step.',
    parsedNameLabel: 'Place name',
    parsedNamePlaceholder: 'e.g. JJ Sarawak Noodle',
    parsedAddressLabel: 'Address',
    parsedAddressPlaceholder: 'e.g. 3 Yung Sheng Rd, 03-127, Singapore 618499',
    parsedRatingLabel: 'Rating (optional)',
    parsedRatingPlaceholder: 'e.g. 4.2',
    searchPlaces: 'Search places',
    sortPlaces: 'Sort places',
    sortDefault: 'Default',
    sortRating: 'Highest rated',
    sortReviews: 'Most reviews',
    transitTitle: 'Direct transit (0 transfers)', transitLocate: 'Direct from me', transitCenter: 'Direct from center', transitMode: 'Transit mode', transitTime: 'Travel time', transitAll: 'All', transitBus: 'Bus', transitRail: 'MRT·LRT', transit15: 'Within 15 min', transit20: 'Within 20 min', transit30: 'Within 30 min', transit45: 'Within 45 min', transitUnlimited: 'All direct', sortDuration: 'Shortest travel time', transitLoading: 'Loading transit data and location…', transitError: 'Location or transit data unavailable. Use Direct from center or try again.', transitActive: 'Direct transit · {count} places', transitEmpty: 'No direct routes match', transitEmptyBody: 'Increase the time limit or choose another origin.', transitBadge: '{icon} {line}{suffix} direct · about {minutes} min ({stops} stops · straight-line walk {walk}m)', transitHint: 'Board {board} → alight {alight}', transitAltLines: 'Other direct: {lines}',
    sortDistance: 'Nearest first', nearbyLocate: 'Near me', nearbyCenter: 'Near map center', nearbyClear: 'Clear', nearbyRadius: 'Search radius',
    nearbyLoading: 'Finding location…',
    nearbyGps: 'Within {radius} of your location · {count} places',
    nearbyCenterActive: 'Within {radius} of selected origin · {count} places',
    nearbyUnsupported: 'Location is unavailable. Use Near map center instead.', nearbyDenied: 'Location permission was denied. Use Near map center instead.', nearbyTimeout: 'Location request timed out. Use Near map center instead.', nearbyUnavailable: 'Could not determine your location. Use Near map center instead.',
    nearbyEmpty: 'No matching places in this radius', nearbyEmptyBody: 'Increase the radius or change your search.',
    noSearchResults: 'No matching places',
    noSearchResultsBody: 'Try another keyword or clear the search filter.',
    parsedReasonLabel: 'Why save it',
    parsedReasonPlaceholder: 'e.g. chewy noodles and good value, want to come back',
    candidateSectionTitle: 'Address candidates',
    candidateHelper: 'Geocoding result',
    candidateListEmpty: 'No address candidates yet.',
    candidateListNotFound: 'No address candidates found. Update the address and try again.',
    candidateLabel: 'Candidate {index}',
    editModeHintNew: 'Ready to save a new place.',
    editModeHintEditing: 'Editing a saved place. Update the title or address if needed, then save again.',
    cancelEditButton: '4-1. Cancel Edit',
    sharedCloudKicker: 'Shared cloud',
    sharedStorageTitle: 'Free shared Supabase storage',
    syncNowButton: 'Refresh shared storage',
    syncStatusConfigHint: 'Add Supabase config to share one list with everyone.',
    syncStatusConfigHintDetailed: 'Add the Supabase URL and anon key in config.js to enable a shared place list for everyone.',
    syncStatusRunning: 'Syncing with shared storage… merging places saved by everyone.',
    syncStatusSuccess: 'Shared storage sync complete. {count} places are now shared.',
    syncStatusError: 'Shared storage sync failed: {message}',
    syncStatusConnected: 'Connected to shared storage. The page will pull the latest list automatically.',
    syncStatusClientError: 'Could not create the Supabase client.',
    syncStatusInitError: 'Shared storage initialization failed. Please review the Supabase setup in the README.',
    collectionKicker: 'Collection',
    savedPlacesTitle: 'Restaurants',
    placeCount: '{count} places',
    placeActionEdit: 'Edit',
    placeActionView: 'View on Google Maps',
    placeActionDirections: 'Directions',
    placeAddressMissing: 'No address provided',
    placeReasonMissing: 'No note provided',
    emptyPlacesTitle: 'No saved places yet',
    emptyPlacesBody: 'Add a new place with OCR and it will appear here and on the map.',
    buildDescriptionAddressPrefix: 'Address: {address}',
    previewPlaceFallback: 'Preview place',
    candidateSearchInProgress: 'Checking address candidates…',
    candidateSearchSuccess: 'Address candidates found. Tap the right place, then save in step 4.',
    candidateSearchNeedInput: 'Run OCR first, or enter a name and address.',
    candidateSearchNoResult: 'No candidates found. Try making the name or address more specific.',
    candidateSearchError: 'Address confirmation failed: {message}',
    candidateSearchProviderError: 'Photon geocoding failed: {status}',
    ocrMissingFile: 'Start by uploading one screenshot.',
    ocrStatusIdle: 'Upload a screenshot, then tap step 2 to run OCR.',
    ocrRunning: 'Running OCR… reading text from the image. The first run may take 10–30 seconds.',
    ocrSuccess: 'OCR is done. Check the fields, then tap step 3 to check the address.',
    ocrError: 'OCR failed: {message}',
    tesseractLoadError: 'Could not load Tesseract.js.',
    supabaseLoadError: 'Could not load the Supabase SDK.',
    cloudFetchError: 'Could not load shared storage: {message}',
    cloudPushError: 'Failed to save to shared storage: {message}',
    saveNeedsName: 'A place name is required before saving.',
    saveNeedsCandidate: 'Tap the correct place card below the map first.',
    duplicatePlace: "This place is already saved: '{name}'. Edit the existing item instead.",
    saveSuccessNew: "'{name}' saved. It will be reflected on this device and in the shared list.",
    saveSuccessEdit: "'{name}' updated. It is ready to sync to the shared list.",
    editModeStarted: "Editing '{name}'. Update the fields and save again.",
    editModeClosed: 'Edit mode closed. Save a new place or select another saved place again.',
    initialDataError: 'Could not load the initial data.',
    localDataInitError: 'Local data initialization failed first.',
    dataLoadFailed: 'Could not load the data.',
    liveMapKicker: 'Live map',
    mapPanelTitle: 'Singapore restaurant view',
    mapBadgeOcr: 'OCR import',
    mapBadgeAddress: 'Address Check',
    mapAriaLabel: 'Restaurant map',
    languageToggleToEnglish: 'English',
    languageToggleToKorean: '한국어',
    languageToggleAriaLabel: 'Switch language',
  },
};

function detectPreferredLanguage(languages = navigator.languages ?? [navigator.language]) {
  const preferred = Array.isArray(languages) ? languages : [languages];
  return preferred.some((value) => String(value || '').toLowerCase().startsWith('ko')) ? 'ko' : 'en';
}

function loadSavedLanguage() {
  try {
    const savedLanguage = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return savedLanguage && translations[savedLanguage] ? savedLanguage : null;
  } catch (error) {
    console.error(error);
    return null;
  }
}

let currentLanguage = loadSavedLanguage() || detectPreferredLanguage();
document.documentElement.lang = currentLanguage;

function t(key, params = {}) {
  const locale = translations[currentLanguage] || translations.ko;
  const template = locale[key] ?? translations.ko[key] ?? key;
  return template.replace(/\{(\w+)\}/g, (_, name) => String(params[name] ?? `{${name}}`));
}

function updateLanguageToggleButton() {
  if (!languageToggleButton) return;

  const nextLanguageLabel = currentLanguage === 'ko' ? t('languageToggleToEnglish') : t('languageToggleToKorean');
  setButtonText(languageToggleButton, nextLanguageLabel);
  languageToggleButton.dataset.language = currentLanguage === 'ko' ? 'en' : 'ko';
  languageToggleButton.setAttribute('aria-label', t('languageToggleAriaLabel'));
}

function applyTranslations() {
  document.title = t('pageTitle');
  updateShadcnCheckboxLabel(t('excludeClosed'));
  document.querySelectorAll('[data-i18n-key]').forEach((node) => {
    if (node.matches('button.shadcn-button')) setButtonText(node, t(node.dataset.i18nKey));
    else node.textContent = t(node.dataset.i18nKey);
  });

  document.querySelectorAll('[data-i18n-placeholder]').forEach((node) => {
    node.setAttribute('placeholder', t(node.dataset.i18nPlaceholder));
  });

  document.querySelectorAll('[data-i18n-aria-label]').forEach((node) => {
    node.setAttribute('aria-label', t(node.dataset.i18nAriaLabel));
  });

  updateLanguageToggleButton();
}

function setLanguage(nextLanguage) {
  if (!translations[nextLanguage] || nextLanguage === currentLanguage) return;

  currentLanguage = nextLanguage;
  document.documentElement.lang = currentLanguage;

  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLanguage);
  } catch (error) {
    console.error(error);
  }

  applyTranslations();
  updateFormMode();
  selectedFileName.textContent = imageUpload.files?.[0]
    ? t('selectedFileChosen', { fileName: imageUpload.files[0].name })
    : t('selectedFileNone');
  updateAllPlaces();

  if (!latestGeocodeCandidates.length) {
    if (geocodeCandidates.classList.contains('empty-state')) {
      geocodeCandidates.textContent = t('candidateListEmpty');
    }
    return;
  }

  renderCandidateList(latestGeocodeCandidates);
}

const map = L.map('map').setView(DEFAULT_CENTER, DEFAULT_ZOOM);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors',
}).addTo(map);

const placeList = document.getElementById('placeList');
const placeCount = document.getElementById('placeCount');
const placeSearchInput = document.getElementById('placeSearchInput');
const placeSortSelect = document.getElementById('placeSortSelect');
const excludeClosedToggle = document.getElementById('excludeClosedToggle');
const nearbyRadiusSelect = document.getElementById('nearbyRadiusSelect');
const transitModeSelect = document.getElementById('transitModeSelect');
const transitTimeSelect = document.getElementById('transitTimeSelect');
const travelTimeSelect = document.getElementById('travelTimeSelect');
const browseFilterStatus = document.getElementById('browseFilterStatus');
const applyBrowseFilterButton = document.getElementById('applyBrowseFilterButton');
const originHubSelect = document.getElementById('originHubSelect');
const entryGateSection = document.getElementById('entryGateSection');
const browseSection = document.getElementById('browseSection');
const registerSection = document.getElementById('registerSection');
const resultsSection = document.getElementById('resultsSection');
const mapPanel = document.getElementById('mapPanel');
const selectedPlacePanel = document.getElementById('selectedPlacePanel');
const browseSummaryBar = document.getElementById('browseSummaryBar');
const browseSummaryText = document.getElementById('browseSummaryText');
const quickFilterControl = document.getElementById('quickFilterControl');
const quickFilterLabel = document.getElementById('quickFilterLabel');
const quickFilterSelect = document.getElementById('quickFilterSelect');
const browseFilterFormBody = document.getElementById('browseFilterFormBody');
const toggleFilterBodyButton = document.getElementById('toggleFilterBodyButton');
const toggleResultsListButton = document.getElementById('toggleResultsListButton');
let resultCount = 0;
let activeMarker = null;
function updateBrowseSummary() {
  const ko = currentLanguage === 'ko';
  const criteria = [];
  const active = travelTimeState.active ? travelTimeState : transitState.active ? transitState : nearbyState.active ? nearbyState : null;
  if (active) {
    const origin = active.originLabel;
    if (travelTimeState.active) criteria.push(`${origin} · ${t('travelAreaSummary', { minutes: active.maxMinutes })}`);
    else if (transitState.active) criteria.push(`${ko ? '직통' : 'Direct'} (${[origin, active.transitLabel, active.timeLabel].join(' · ')})`);
    else criteria.push(`${ko ? '반경' : 'Radius'} ${(active.radiusMeters / 1000).toFixed(1)}km (${origin})`);
  }
  if (placeSearchInput.value.trim()) criteria.push(`${ko ? '키워드' : 'Keyword'} "${placeSearchInput.value.trim()}"`);
  if (!criteria.length) criteria.push(ko ? '전체' : 'All');
  if (placeSortSelect.value !== 'default') criteria.push(placeSortSelect.selectedOptions[0].textContent);
  criteria.push(`${resultCount} / ${allPlaces.length}${ko ? '개' : ''}`);
  browseSummaryText.textContent = criteria.join(' · ');
  const source = travelTimeState.active ? travelTimeSelect : transitState.active ? transitTimeSelect : nearbyState.active ? nearbyRadiusSelect : null;
  quickFilterControl.hidden = !source;
  if (source) {
    quickFilterLabel.textContent = t(nearbyState.active ? 'quickRadius' : 'quickTravelTime');
    quickFilterSelect.replaceChildren(...Array.from(source.options, option => option.cloneNode(true)));
    quickFilterSelect.value = source.value;
  }
  setButtonText(toggleFilterBodyButton, browseFilterFormBody.hidden ? (ko ? '필터' : 'Filters') : (ko ? '필터 닫기' : 'Close filters'));
  toggleFilterBodyButton.setAttribute('aria-expanded', String(!browseFilterFormBody.hidden));
  setButtonText(toggleResultsListButton, resultsSection.hidden ? (ko ? `목록 보기 (${resultCount}개)` : `Show list (${resultCount})`) : (ko ? '목록 숨기기' : 'Hide list'));
  toggleResultsListButton.setAttribute('aria-expanded', String(!resultsSection.hidden));
}
function clearSelectedPlace() {
  selectedPlacePanel.hidden = true;
  unmountShadcnButtons(selectedPlacePanel);
  unmountShadcnCards(selectedPlacePanel);
  selectedPlacePanel.innerHTML = '';
  transitRouteLayer?.clearLayers();
  if (activeMarker) activeMarker.getElement()?.classList.remove('active-place-marker');
  activeMarker = null;
  setActiveCard(null);
}
function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}
function mobileScroll(element) {
  if (window.matchMedia('(max-width: 760px)').matches && !isElementComfortablyVisible(element)) element.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
}
let filterMode = 'all', originMode = 'gps', browseRequest = 0;
const transitState = { active: false, mode: null, origin: null, transitMode: 'all', maxMinutes: 30 };
const travelTimeState = { active: false, origin: null, grid: null, minutes: null, maxMinutes: 30 };
let transitIndexPromise, transitIndex, transitRouteLayer;
let directGridPromise;
let travelAreaLayer, travelAreaRenderer;
async function loadDirectTransitArea(origin, index, mode) {
  directGridPromise ||= fetch('./data/reachability/manifest.json').then(response => {
    if (!response.ok) throw new Error('Direct-transit area unavailable');
    return response.json();
  }).catch(error => { directGridPromise = null; throw error; });
  try { return buildDirectTransitGrid(await directGridPromise, origin, index, mode); }
  catch (error) { directGridPromise = null; throw error; }
}
const nearbyState = { active: false, mode: null, origin: null, radiusMeters: 1000 };
let nearbyCircleLayer = null;
let nearbyOriginMarker = null;

const uploadPanel = document.getElementById('uploadPanel');
const imageUpload = document.getElementById('imageUpload');
const runOcrButton = document.getElementById('runOcrButton');
const previewButton = document.getElementById('previewButton');
const saveParsedPlaceButton = document.getElementById('saveParsedPlace');
const syncNowButton = document.getElementById('syncNowButton');
const cancelEditButton = document.getElementById('cancelEditButton');
const ocrStepSection = document.getElementById('ocrStepSection');
const reviewStepSection = document.getElementById('reviewStepSection');
const saveStepSection = document.getElementById('saveStepSection');
const ocrStatus = document.getElementById('ocrStatus');
const syncStatus = document.getElementById('syncStatus');
const selectedFileName = document.getElementById('selectedFileName');
const languageToggleButton = document.getElementById('languageToggleButton');
const geocodeCandidates = document.getElementById('geocodeCandidates');
const editModeHint = document.getElementById('editModeHint');

const fieldRefs = {
  name: document.getElementById('parsedName'),
  address: document.getElementById('parsedAddress'),
  reason: document.getElementById('parsedReason'),
  rating: document.getElementById('parsedRating'),
};

const markers = [];
let markerGroup;
let allPlaces = [];
let seedPlaces = [];
let userPlaces = [];
let activeCard = null;
let previewMarker = null;
let latestSourceText = '';
let latestParsedData = null;
let latestGeocodeCandidates = [];
let selectedGeocodeCandidate = null;
let editingPlaceId = null;
let supabaseClient = null;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatRatingLabel(place) {
  const rating = place?.rating == null || place?.rating === '' ? NaN : Number(place.rating);
  if (!Number.isFinite(rating)) return '';
  const reviewCount = place?.reviewCount == null || place?.reviewCount === '' ? NaN : Number(place.reviewCount);
  return `★ ${rating.toFixed(1)}${Number.isFinite(reviewCount) && reviewCount > 0 ? ` (${reviewCount.toLocaleString()})` : ''}`;
}

function transitBadge(route) {
  return t('transitBadge', { icon: route.kind === 'bus' ? (currentLanguage === 'ko' ? '버스' : 'Bus') : (currentLanguage === 'ko' ? '지하철' : 'MRT'), line: route.line, suffix: route.kind === 'rail' && currentLanguage === 'ko' ? '선' : '', minutes: route.estimatedMinutes, stops: route.stopCount, walk: route.walkMeters });
}
function transitHint(route) {
  const base = t('transitHint', { board: route.boardName, alight: route.alightName });
  return route.altLines?.length ? `${base} · ${t('transitAltLines', { lines: route.altLines.join(', ') })}` : base;
}
function buildDescription(place) {
  const fragments = [];
  const ratingLabel = formatRatingLabel(place);
  if (ratingLabel) fragments.push(ratingLabel);
  if (place.category) fragments.push(place.category);
  if (place.reason) fragments.push(formatPlaceReason(place.reason));
  if (place.directRoute) fragments.push(transitBadge(place.directRoute), transitHint(place.directRoute));
  if (place.address) fragments.push(t('buildDescriptionAddressPrefix', { address: place.address }));
  if (Number.isFinite(place.distanceMeters)) fragments.push(`${formatDistance(place.distanceMeters)}`);
  return fragments.filter(Boolean).join(' · ');
}

function setStatus(message, variant = 'default') {
  delete ocrStatus.dataset.i18nKey;
  ocrStatus.textContent = message;
  ocrStatus.className = 'status-message';
  if (variant !== 'default') {
    ocrStatus.classList.add(variant);
  }
}

function setSyncStatus(message, variant = 'default') {
  syncStatus.textContent = message;
  syncStatus.className = 'status-message';
  if (variant !== 'default') {
    syncStatus.classList.add(variant);
  }
}

function setStepVisibility({
  showOcr = false,
  showReview = false,
  showSave = false,
} = {}) {
  const shouldShowUploadPanel = showOcr || showReview || showSave;
  uploadPanel.hidden = !shouldShowUploadPanel;
  ocrStepSection.hidden = !showOcr;
  reviewStepSection.hidden = !showReview;
  saveStepSection.hidden = !showSave;
}

function isCompactMobileViewport() {
  if (window.matchMedia) {
    return window.matchMedia('(max-width: 768px)').matches;
  }
  return window.innerWidth <= 768;
}

function isElementComfortablyVisible(section) {
  if (!section || typeof section.getBoundingClientRect !== 'function') return false;

  const rect = section.getBoundingClientRect();
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  if (!viewportHeight) return false;

  const topPadding = isCompactMobileViewport() ? 72 : 24;
  const bottomPadding = isCompactMobileViewport() ? Math.max(140, Math.round(viewportHeight * 0.24)) : 24;

  return rect.top >= topPadding && rect.bottom <= viewportHeight - bottomPadding;
}

function shouldCenterStepOnMobile(section) {
  if (!isCompactMobileViewport()) return false;
  if (!section || typeof section.getBoundingClientRect !== 'function') return true;

  const rect = section.getBoundingClientRect();
  const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
  if (!viewportHeight) return true;

  return rect.height <= viewportHeight * 0.78;
}

function buildStepScrollOptions(section) {
  return {
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: shouldCenterStepOnMobile(section) ? 'center' : 'start',
    inline: 'nearest',
  };
}

function revealStep(section) {
  if (!section) return;
  section.hidden = false;
  if (isElementComfortablyVisible(section)) return;
  section.scrollIntoView(buildStepScrollOptions(section));
}

function getSupabaseConfig() {
  return window.MYPLACES_SUPABASE_CONFIG || {};
}

function isSupabaseConfigured() {
  const { url, anonKey } = getSupabaseConfig();
  return Boolean(url && anonKey);
}

function ensureSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  if (!isSupabaseConfigured()) return null;
  if (!window.supabase?.createClient) {
    throw new Error(t('supabaseLoadError'));
  }

  const { url, anonKey } = getSupabaseConfig();
  supabaseClient = window.supabase.createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return supabaseClient;
}

function updateSyncControls() {
  const configured = isSupabaseConfigured();
  syncNowButton.disabled = !configured;
}

function updateFormMode() {
  const isEditing = Boolean(editingPlaceId);
  setButtonText(saveParsedPlaceButton, isEditing ? t('step4ActionEdit') : t('step4Action'));
  cancelEditButton.hidden = !isEditing;
  editModeHint.textContent = isEditing ? t('editModeHintEditing') : t('editModeHintNew');
}

function startEditingPlace(place) {
  showView('register', true);
  editingPlaceId = place.id;
  latestParsedData = { ...place };
  latestSourceText = '';
  populateForm(place);
  renderCandidateList([buildCandidateFromPlace(place)]);
  setStepVisibility({ showOcr: true, showReview: true, showSave: true });
  updateFormMode();
  setStatus(t('editModeStarted', { name: place.name }), 'success');
  revealStep(reviewStepSection);
}

function stopEditingPlace() {
  editingPlaceId = null;
  latestGeocodeCandidates = [];
  selectedGeocodeCandidate = null;
  clearPreviewMarker();
  geocodeCandidates.className = 'candidate-list empty-state';
  geocodeCandidates.textContent = t('candidateListEmpty');
  setStepVisibility({ showOcr: Boolean(imageUpload.files?.length), showReview: false, showSave: false });
  updateFormMode();
}

function setActiveCard(cardElement) {
  if (activeCard) activeCard.classList.remove('active');
  activeCard = cardElement;
  if (activeCard) activeCard.classList.add('active');
}

function clearMarkers() {
  markerGroup?.clearLayers();
  markers.length = 0;
}

function clearPreviewMarker() {
  if (previewMarker) {
    previewMarker.remove();
    previewMarker = null;
  }
}

function isPlaceCardActionTarget(target) {
  return Boolean(target?.closest('.place-edit-button, .place-action-link'));
}

function renderPlaces() {
  const query = placeSearchInput.value.trim().toLocaleLowerCase();
  let filteredPlaces = allPlaces.filter((place) =>
    (!excludeClosedToggle.checked || !['폐업함', '임시 휴업'].includes(place.category)) && [place.name, place.category, place.address, place.reason].some((value) => String(value || '').toLocaleLowerCase().includes(query))
  );
  if (transitState.active && transitIndex) filteredPlaces = findDirectTransitPlaces(filteredPlaces, transitState.origin, transitIndex, { mode: transitState.transitMode, maxMinutes: transitState.maxMinutes });
  if (travelTimeState.active) filteredPlaces = filterPlacesByTravelTime(filteredPlaces, travelTimeState.grid, travelTimeState.minutes, travelTimeState.maxMinutes);
  if (nearbyState.active && nearbyState.origin) filteredPlaces = filterPlacesWithinRadius(filteredPlaces, nearbyState.origin, nearbyState.radiusMeters);
  if (placeSortSelect.value === 'distance-asc' && nearbyState.active) filteredPlaces.sort((a, b) => a.distanceMeters - b.distanceMeters);
  if (placeSortSelect.value === 'duration-asc' && transitState.active) filteredPlaces.sort((a, b) => a.directRoute.estimatedMinutes - b.directRoute.estimatedMinutes);
  if (placeSortSelect.value === 'duration-asc' && travelTimeState.active) filteredPlaces.sort((a, b) => a.travelMinutes - b.travelMinutes);
  const sortField = { 'rating-desc': 'rating', 'reviews-desc': 'reviewCount' }[placeSortSelect.value];
  if (sortField) filteredPlaces.sort((a, b) => (Number.isFinite(b[sortField]) ? b[sortField] : -1) - (Number.isFinite(a[sortField]) ? a[sortField] : -1));

  resultCount = filteredPlaces.length;
  updateBrowseSummary();
  clearSelectedPlace();
  const count = query || nearbyState.active || transitState.active || travelTimeState.active ? `${filteredPlaces.length} / ${allPlaces.length}` : filteredPlaces.length;
  placeCount.textContent = t('placeCount', { count });
  if (nearbyState.active && nearbyState.origin) {
    setNearbyStatus(
      nearbyState.mode === 'gps' ? 'nearbyGps' : 'nearbyCenterActive',
      { radius: formatDistance(nearbyState.radiusMeters), count: filteredPlaces.length },
      'success'
    );
  }
  if (transitState.active) setTransitStatus('transitActive', { count: filteredPlaces.length }, 'success');
  travelAreaLayer?.remove();
  travelAreaLayer = null;
  const travelLegend = document.getElementById('travelLegend');
  const areaState = travelTimeState.active ? travelTimeState : transitState.active ? transitState : null;
  travelLegend.hidden = !areaState;
  if (transitState.active && !transitState.maxMinutes) {
    travelLegend.textContent = currentLanguage === 'ko' ? '직통 도달 영역을 보려면 이동시간을 선택해 주세요.' : 'Choose a time limit to see the direct-transit area.';
  } else if (transitState.active && !transitState.grid) {
    travelLegend.textContent = currentLanguage === 'ko' ? '직통 도달 영역을 불러오지 못했습니다. 식당 결과는 볼 수 있습니다.' : 'Direct-transit area unavailable. Restaurant results are still available.';
  } else if (areaState) {
    travelAreaRenderer ||= L.canvas({ padding: 0.5 });
    const contours = travelTimeContours(areaState.grid, areaState.minutes, areaState.maxMinutes);
    const legendTitle = document.createElement('strong');
    legendTitle.textContent = transitState.active
      ? (currentLanguage === 'ko' ? '직통 예상 이동시간' : 'Estimated direct-transit time')
      : (currentLanguage === 'ko' ? '예상 이동시간' : 'Estimated travel time');
    const items = contours.map((contour, index) => {
      const item = document.createElement('span');
      const swatch = document.createElement('span');
      swatch.className = 'travel-legend-swatch';
      swatch.style.backgroundColor = TRAVEL_COLORS[index];
      item.append(swatch, currentLanguage === 'ko' ? `${contour.minutes}분 이내` : `${contour.minutes} min`);
      return item;
    });
    const note = document.createElement('span');
    note.textContent = currentLanguage === 'ko' ? '약 500m 격자 기반 추정 · 경계 보간' : 'Approximate 500m grid · interpolated edges';
    travelLegend.replaceChildren(legendTitle, ...items, note);
    travelAreaLayer = L.featureGroup(contours.map((contour, index) => ({ contour, color: TRAVEL_COLORS[index] })).reverse()
      .map(({ contour, color }) => L.geoJSON(contour.geometry, { renderer: travelAreaRenderer, style: { stroke: false, fillColor: color, fillOpacity: 0.5 }, interactive: false }))).addTo(map);
    if (travelTimeState.active) L.circleMarker(travelTimeState.origin, { radius: 7, color: '#fff', weight: 2, fillColor: '#1d4ed8', fillOpacity: 1 }).addTo(travelAreaLayer);
  }
  if (transitRouteLayer) transitRouteLayer.clearLayers();
  if (transitState.active) {
    if (!transitRouteLayer) transitRouteLayer = L.layerGroup().addTo(map);
    L.circleMarker(transitState.origin, { radius: 7, color: '#fff', fillColor: '#1d4ed8', fillOpacity: 1 }).addTo(transitRouteLayer);
  }
  unmountShadcnButtons(placeList);
  unmountShadcnCards(placeList);
  placeList.innerHTML = '';
  clearMarkers();
  setActiveCard(null);

  const bounds = [];
  markerGroup ||= (L.markerClusterGroup ? L.markerClusterGroup({ maxClusterRadius: 42, spiderfyOnMaxZoom: true, showCoverageOnHover: false }) : L.layerGroup()).addTo(map);

  filteredPlaces.forEach((place) => {
    const marker = L.marker([place.lat, place.lng], { icon: restaurantIcon, title: place.name }).addTo(markerGroup);
    marker.bindTooltip(escapeHtml(place.name), { direction: 'top', offset: [0, -24] });
    markers.push(marker);
    bounds.push([place.lat, place.lng]);

    function createPlaceCardContent(selected = false) {
    const actionLinks = buildPlaceActionLinks(place, travelTimeState.active ? { origin: travelTimeState.origin, travelmode: 'transit' } : transitState.active ? { origin: transitState.origin, travelmode: 'transit' } : nearbyState.active ? { origin: nearbyState.origin } : {});
    const ratingLabel = formatRatingLabel(place);
    if (!selected) {
      const travelMinutes = Number.isFinite(place.travelMinutes) ? place.travelMinutes : place.directRoute?.estimatedMinutes;
      const meta = [ratingLabel, place.category, Number.isFinite(place.distanceMeters) ? formatDistance(place.distanceMeters) : '', Number.isFinite(travelMinutes) ? t('travelPlaceMinutes', { minutes: travelMinutes }) : ''].filter(Boolean).map(escapeHtml).join(' · ');
      return `<a class="place-list-link" href="${escapeHtml(actionLinks.viewUrl)}" target="_blank" rel="noreferrer noopener" aria-label="${escapeHtml(`${place.name} ${t('placeActionView')}`)}"><span class="place-list-icon" aria-hidden="true">⌖</span><span class="place-list-info"><span class="place-list-name">${escapeHtml(place.name)}</span>${meta ? `<span class="place-list-meta">${meta}</span>` : ''}</span><span class="place-list-arrow" aria-hidden="true">↗</span></a>`;
    }
    const hasBadges = Boolean(ratingLabel || place.category || Number.isFinite(place.distanceMeters));
    return `
      <div class="place-card-glow"></div>
      <div class="place-card-head">
        <div>
          <h3>${escapeHtml(place.name)}</h3>
          ${place.address || !hasBadges ? `<p class="place-card-address">${escapeHtml(place.address || t('placeAddressMissing'))}</p>` : ''}
          ${hasBadges ? `<div class="place-meta-badges">
            ${Number.isFinite(place.distanceMeters) ? `<span class="place-distance-badge">${formatDistance(place.distanceMeters)}</span>` : ''}
            ${ratingLabel ? `<span class="place-rating-badge">${escapeHtml(ratingLabel)}</span>` : ''}
            ${place.category ? `<span class="place-category-badge${['폐업함', '임시 휴업'].includes(place.category) ? ' is-closed' : ''}">${escapeHtml(place.category)}</span>` : ''}
          </div>` : ''}
        </div>
        <div class="place-card-head-actions">
          ${selected ? `<button id="closeSelectedPlaceButton" type="button" class="secondary-button">${currentLanguage === 'ko' ? '닫기' : 'Close'}</button>` : ''}
          <button type="button" class="place-edit-button primary-button" aria-label="${escapeHtml(`${place.name} ${t('placeActionEdit')}`)}">${escapeHtml(t('placeActionEdit'))}</button>
        </div>
      </div>
      ${place.directRoute ? `<div class="direct-route-estimate"><div class="place-transit-badge">${escapeHtml(transitBadge(place.directRoute))}</div><p class="place-transit-route-hint">${escapeHtml(transitHint(place.directRoute))}</p>${selected ? `<p class="status-message">${currentLanguage === 'ko' ? '직통 검색의 추정 경로입니다. 기본 선은 정류장을 직선으로 연결합니다.' : 'This direct-route estimate connects stops with straight lines.'}</p>` : ''}</div>` : ''}
      ${Number.isFinite(place.travelMinutes) ? `<div class="place-transit-badge">${escapeHtml(t('travelPlaceMinutes', { minutes: place.travelMinutes }))}</div>` : ''}
      <p class="place-card-note">${escapeHtml(formatPlaceReason(place.reason) || t('placeReasonMissing'))}</p>
      <div class="place-actions">
        <a
          class="place-action-link primary-button"
          aria-label="${escapeHtml(`${place.name} ${t('placeActionView')}`)}"
          href="${escapeHtml(actionLinks.viewUrl)}"
          target="_blank"
          rel="noreferrer noopener"
        >
          <span class="google-maps-icon" aria-hidden="true">
            <span class="gm-pin-head"></span>
            <span class="gm-pin-tail"></span>
          </span>
          <span>${escapeHtml(t('placeActionView'))}</span>
        </a>
        <a
          class="place-action-link secondary-button directions-action"
          aria-label="${escapeHtml(`${place.name} ${t('placeActionDirections')}`)}"
          href="${escapeHtml(actionLinks.directionsUrl)}"
          target="_blank"
          rel="noreferrer noopener"
        >
          <span class="google-maps-icon route" aria-hidden="true">
            <span class="gm-pin-head"></span>
            <span class="gm-pin-tail"></span>
          </span>
          <span>${escapeHtml(t('placeActionDirections'))}</span>
        </a>
      </div>
      ${selected && window.MYPLACES_ROUTE_ENDPOINT && (travelTimeState.active || transitState.active || nearbyState.active) ? `<div class="route-panel"><div class="route-panel-heading">${currentLanguage === 'ko' ? '이동 경로' : 'YOUR ROUTE'}</div><button type="button" class="primary-button show-actual-route"><span>${currentLanguage === 'ko' ? '실제 이동경로 보기' : 'Show route on map'}</span><span aria-hidden="true">↗</span></button><p class="route-privacy">${currentLanguage === 'ko' ? '경로 검색 시 출발지와 목적지가 경로 제공자에게 전달됩니다.' : 'Your origin and destination are shared with the routing provider.'}</p><p class="actual-route-status" role="status"></p></div>` : ''}
    `;

    }
    const item = document.createElement('li');
    item.className = 'place-card';
    mountShadcnCard(item, createPlaceCardContent());
    mountShadcnButtons(item);
    const editButton = item.querySelector('.place-edit-button');
    editButton?.addEventListener('click', (event) => {
      event.stopPropagation();
      startEditingPlace(place);
    });

    item.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.stopPropagation();
      });
    });

    function selectPlace(fromList) {
      clearSelectedPlace();
      setActiveCard(item);
      activeMarker = marker;
      marker.getElement()?.classList.add('active-place-marker');
      selectedPlacePanel.innerHTML = '<div class="place-card"></div>';
      mountShadcnCard(selectedPlacePanel.querySelector('.place-card'), createPlaceCardContent(true));
      mountShadcnButtons(selectedPlacePanel);
      selectedPlacePanel.hidden = false;
      selectedPlacePanel.querySelector('#closeSelectedPlaceButton').addEventListener('click', () => { clearSelectedPlace(); transitRouteLayer?.clearLayers(); });
      selectedPlacePanel.querySelector('.place-edit-button').addEventListener('click', () => startEditingPlace(place));
      selectedPlacePanel.querySelector('.show-actual-route')?.addEventListener('click', async event => {
        const button = event.currentTarget;
        const status = selectedPlacePanel.querySelector('.actual-route-status');
        const origin = travelTimeState.origin || transitState.origin || nearbyState.origin;
        button.disabled = true;
        status.textContent = currentLanguage === 'ko' ? '경로를 불러오는 중…' : 'Loading route…';
        try {
          const route = await fetchOneMapRoute(window.MYPLACES_ROUTE_ENDPOINT, origin, { lat: Number(place.lat), lng: Number(place.lng) });
          if (!selectedPlacePanel.contains(button)) return;
          transitRouteLayer ||= L.layerGroup().addTo(map);
          transitRouteLayer.clearLayers();
          for (const leg of route.legs) {
            L.polyline(leg.points, { color: leg.mode === 'WALK' ? '#44403c' : leg.mode === 'BUS' ? '#1d4ed8' : '#0f766e', weight: leg.mode === 'WALK' ? 3 : 5, dashArray: leg.mode === 'WALK' ? '6 8' : null }).addTo(transitRouteLayer);
          }
          const estimate = selectedPlacePanel.querySelector('.direct-route-estimate');
          if (estimate) estimate.hidden = true;
          const bounds = L.featureGroup(transitRouteLayer.getLayers()).getBounds();
          if (bounds.isValid()) map.fitBounds(bounds, { paddingTopLeft: [72, 110], paddingBottomRight: [48, 48], animate: false });
          const summary = Number.isFinite(route.duration) ? (currentLanguage === 'ko' ? `OneMap 경로 · 약 ${Math.ceil(route.duration / 60)}분` : `OneMap route · about ${Math.ceil(route.duration / 60)} min`) : 'OneMap route';
          const modes = currentLanguage === 'ko' ? { WALK: '도보', BUS: '버스', SUBWAY: '지하철', RAIL: '철도' } : { WALK: 'Walk', BUS: 'Bus', SUBWAY: 'MRT', RAIL: 'Rail' };
          status.textContent = `${summary} · ${route.legs.map(leg => [modes[leg.mode] || leg.mode, leg.route, leg.from && leg.to ? `(${leg.from} → ${leg.to})` : ''].filter(Boolean).join(' ')).join(' → ')}`;
        } catch {
          if (selectedPlacePanel.contains(button)) status.textContent = currentLanguage === 'ko' ? '경로를 불러오지 못했습니다. 구글맵 길찾기를 이용해 주세요.' : 'Route unavailable. Please use Google Maps directions.';
        } finally {
          if (selectedPlacePanel.contains(button)) button.disabled = false;
        }
      });
      if (place.directRoute && transitRouteLayer) {
        transitRouteLayer.clearLayers();
        const r = place.directRoute;
        L.circleMarker(r.originPoint, { radius: 7, color: '#fff', weight: 2, fillColor: '#1d4ed8', fillOpacity: 1 }).addTo(transitRouteLayer);
        L.circleMarker(r.boardPoint, { radius: 5, color: '#fff', weight: 2, fillColor: '#1d4ed8', fillOpacity: 1 }).bindTooltip(`${currentLanguage === 'ko' ? '승차' : 'Board'}: ${escapeHtml(r.boardName)}`).addTo(transitRouteLayer);
        L.circleMarker(r.alightPoint, { radius: 5, color: '#fff', weight: 2, fillColor: '#0f766e', fillOpacity: 1 }).bindTooltip(`${currentLanguage === 'ko' ? '하차' : 'Alight'}: ${escapeHtml(r.alightName)}`).addTo(transitRouteLayer);
        L.polyline([r.originPoint, r.boardPoint], { color: '#44403c', weight: 3, dashArray: '6 8' }).addTo(transitRouteLayer);
        L.polyline(r.pathCoords, { color: r.kind === 'rail' ? '#0f766e' : '#1d4ed8', weight: 5 }).addTo(transitRouteLayer);
        L.polyline([r.alightPoint, [place.lat, place.lng]], { color: '#44403c', weight: 3, dashArray: '6 8' }).addTo(transitRouteLayer);
        const routeBounds = L.featureGroup(transitRouteLayer.getLayers()).getBounds();
        if (routeBounds.isValid()) {
          map.fitBounds(routeBounds, { paddingTopLeft: [72, 110], paddingBottomRight: [48, 48], animate: false });
        }
      } else {
        if (fromList && markerGroup && typeof markerGroup.zoomToShowLayer === 'function') {
          markerGroup.zoomToShowLayer(marker, () => {
            map.flyTo([place.lat, place.lng], Math.max(map.getZoom(), 16), { duration: prefersReducedMotion() ? 0 : 0.5 });
            marker.getElement()?.classList.add('active-place-marker');
          });
        } else {
          map.flyTo([place.lat, place.lng], 16, { duration: prefersReducedMotion() ? 0 : 0.8 });
        }
      }
      if (fromList) mobileScroll(mapPanel);
    }
    item.addEventListener('click', (event) => {
      if (!isPlaceCardActionTarget(event.target)) selectPlace(true);
    });
    marker.on('click', () => selectPlace(false));
    placeList.appendChild(item);
  });

  if (!filteredPlaces.length) {
    const item = document.createElement('li');
    item.className = 'place-card empty-place-card';
    item.innerHTML = `
      <h3>${escapeHtml(t(query ? 'noSearchResults' : travelTimeState.active ? 'travelEmpty' : transitState.active ? 'transitEmpty' : nearbyState.active ? 'nearbyEmpty' : 'emptyPlacesTitle'))}</h3>
      <p>${escapeHtml(t(query ? 'noSearchResultsBody' : travelTimeState.active ? 'travelEmptyBody' : transitState.active ? 'transitEmptyBody' : nearbyState.active ? 'nearbyEmptyBody' : 'emptyPlacesBody'))}</p>
    `;
    placeList.appendChild(item);
  }

  if (nearbyCircleLayer) nearbyCircleLayer.remove();
  if (nearbyOriginMarker) nearbyOriginMarker.remove();
  nearbyCircleLayer = null;
  nearbyOriginMarker = null;
  if (nearbyState.active && nearbyState.origin) {
    nearbyCircleLayer = L.circle(nearbyState.origin, {
      radius: nearbyState.radiusMeters,
      color: '#c2410c',
      weight: 2,
      fillColor: '#c2410c',
      fillOpacity: 0.12,
    }).addTo(map);
    nearbyOriginMarker = L.circleMarker(nearbyState.origin, {
      radius: 7,
      color: '#ffffff',
      weight: 2,
      fillColor: '#1d4ed8',
      fillOpacity: 1,
    }).addTo(map);
    const radiusBounds = getBoundsForRadius(nearbyState.origin, nearbyState.radiusMeters);
    map.fitBounds(radiusBounds || nearbyCircleLayer.getBounds(), { padding: [40, 40], animate: false });
  } else if (travelAreaLayer?.getBounds().isValid()) {
    map.fitBounds(travelAreaLayer.getBounds(), { padding: [40, 40], animate: false });
  } else if (bounds.length > 0) {
    map.fitBounds(bounds, { padding: [40, 40] });
  } else {
    map.setView(DEFAULT_CENTER, DEFAULT_ZOOM);
  }
}

function loadSavedPlaces() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed
          .map((place) => normalizePlaceTimestamps(place))
          .filter((place) => !isBlockedPlaceId(place.id))
      : [];
  } catch (error) {
    console.error(error);
    return [];
  }
}

function persistSavedPlaces() {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(userPlaces.map((place) => normalizePlaceTimestamps(place)))
  );
}

async function fetchRemotePlaces() {
  const client = ensureSupabaseClient();
  if (!client) return [];

  const { data, error } = await client
    .from('shared_places')
    .select('id, created_at, updated_at, payload')
    .order('updated_at', { ascending: false });

  if (error) {
    throw new Error(t('cloudFetchError', { message: error.message }));
  }

  return hydratePlacesFromRows(data || []);
}

async function pushPlacesToCloud(places) {
  const client = ensureSupabaseClient();
  if (!client || !places.length) return;

  const { error } = await client.from('shared_places').upsert(buildSupabaseRows(places), {
    onConflict: 'id',
  });

  if (error) {
    throw new Error(t('cloudPushError', { message: error.message }));
  }
}

async function syncPlacesWithCloud(options = {}) {
  const { announce = true } = options;
  const client = ensureSupabaseClient();

  if (!client) {
    updateSyncControls();
    if (announce) {
      setSyncStatus(t('syncStatusConfigHintDetailed'));
    }
    return;
  }

  syncNowButton.disabled = true;
  if (announce) {
    setSyncStatus(t('syncStatusRunning'));
  }

  try {
    const pendingLocalPlaces = userPlaces.filter((place) => place?.cloudPending === true);
    let remotePlaces = await fetchRemotePlaces();

    if (pendingLocalPlaces.length) {
      await pushPlacesToCloud(pendingLocalPlaces);
      remotePlaces = await fetchRemotePlaces();
    }

    userPlaces = remotePlaces;
    persistSavedPlaces();
    updateAllPlaces();
    setSyncStatus(t('syncStatusSuccess', { count: userPlaces.length }), 'success');
  } catch (error) {
    if (error instanceof TypeError && /fetch/i.test(error.message)) console.warn(error);
    else console.error(error);
    setSyncStatus(t('syncStatusError', { message: error.message }), 'error');
  } finally {
    updateSyncControls();
  }
}

async function restoreCloudSession() {
  updateSyncControls();

  if (!isSupabaseConfigured()) {
    setSyncStatus(t('syncStatusConfigHintDetailed'));
    return;
  }

  const client = ensureSupabaseClient();
  if (!client) {
    setSyncStatus(t('syncStatusClientError'), 'error');
    return;
  }

  setSyncStatus(t('syncStatusConnected'), 'success');
  await syncPlacesWithCloud({ announce: false });
}

function updateAllPlaces() {
  allPlaces = [...new Map([...userPlaces, ...seedPlaces].map((place) => [place.id, place]).reverse()).values()].reverse();
  renderPlaces();
}

function populateForm(parsed) {
  fieldRefs.name.value = parsed.name || '';
  fieldRefs.address.value = parsed.address || '';
  fieldRefs.reason.value = latestSourceText || parsed.reason || '';
  fieldRefs.rating.value = parsed.rating ?? '';
}

function readFormDraft() {
  return {
    ...latestParsedData,
    name: fieldRefs.name.value.trim(),
    address: fieldRefs.address.value.trim(),
    reason: fieldRefs.reason.value.trim(),
    rating: fieldRefs.rating.value,
    sourceText: latestSourceText || latestParsedData?.sourceText || '',
    sourceType: latestParsedData?.sourceType || 'image',
  };
}

function renderCandidateList(candidates) {
  latestGeocodeCandidates = candidates;

  if (!candidates.length) {
    geocodeCandidates.className = 'candidate-list empty-state';
    geocodeCandidates.textContent = t('candidateListNotFound');
    selectedGeocodeCandidate = null;
    clearPreviewMarker();
    return;
  }

  geocodeCandidates.className = 'candidate-list';
  geocodeCandidates.innerHTML = '';

  candidates.forEach((candidate, index) => {
    const label = document.createElement('label');
    label.className = 'candidate-card';
    if (index === 0) label.classList.add('selected');
    label.innerHTML = `
      <div>
        <span class="candidate-title">
          <input type="radio" name="geocodeCandidate" value="${index}" ${index === 0 ? 'checked' : ''} />
          ${escapeHtml(t('candidateLabel', { index: index + 1 }))}
        </span>
        <p class="candidate-description">${escapeHtml(candidate.displayName)}</p>
      </div>
    `;

    label.addEventListener('change', () => {
      selectCandidate(index);
    });
    label.addEventListener('click', () => {
      selectCandidate(index);
    });

    geocodeCandidates.appendChild(label);
  });

  selectCandidate(0);
}

function selectCandidate(index) {
  selectedGeocodeCandidate = latestGeocodeCandidates[index] || null;

  [...geocodeCandidates.querySelectorAll('.candidate-card')].forEach((node, nodeIndex) => {
    node.classList.toggle('selected', nodeIndex === index);
    const radio = node.querySelector('input[type="radio"]');
    if (radio) radio.checked = nodeIndex === index;
  });

  if (!selectedGeocodeCandidate) {
    clearPreviewMarker();
    return;
  }

  setMapVisible(true);
  const lat = Number(selectedGeocodeCandidate.lat);
  const lng = Number(selectedGeocodeCandidate.lng);
  clearPreviewMarker();
  previewMarker = L.circleMarker([lat, lng], {
    radius: 10,
    weight: 3,
    color: '#be123c',
    fillColor: '#fb7185',
    fillOpacity: 0.8,
  }).addTo(map);

  const draft = readFormDraft();
  previewMarker.bindPopup(`
    <div>
      <h3 class="popup-title">${escapeHtml(draft.name || t('previewPlaceFallback'))}</h3>
      <p class="popup-desc">${escapeHtml(draft.address || selectedGeocodeCandidate.displayName)}</p>
    </div>
  `);
  previewMarker.openPopup();
  map.flyTo([lat, lng], 16, { duration: prefersReducedMotion() ? 0 : 0.8 });
}

function uniqueQueries(values) {
  const seen = new Set();
  return values.filter((value) => {
    const normalized = String(value || '').trim();
    if (!normalized || seen.has(normalized)) return false;
    seen.add(normalized);
    return true;
  });
}

function buildGeocodeQueries(draft) {
  const normalizedAddress = String(draft.address || '')
    .replace(/,\s*#?\d{1,3}-\d{1,4}(?=,|\s|$)/g, '')
    .replace(/\bRd\b/g, 'Road')
    .replace(/\bSt\b/g, 'Street')
    .replace(/\bAve\b/g, 'Avenue')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const postcodeMatch = normalizedAddress.match(/\b(\d{6})\b/);
  const postcode = postcodeMatch ? postcodeMatch[1] : '';

  return uniqueQueries([
    draft.address,
    normalizedAddress,
    postcode ? `${postcode} Singapore` : '',
    [draft.name, normalizedAddress, 'Singapore'].filter(Boolean).join(', '),
    [draft.name, 'Singapore'].filter(Boolean).join(', '),
  ]);
}

async function requestPhotonGeocode(query) {
  const url = new URL('https://photon.komoot.io/api/');
  url.searchParams.set('limit', '3');
  url.searchParams.set('q', query);

  const response = await fetch(url, {
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(t('candidateSearchProviderError', { status: response.status }));
  }

  const payload = await response.json();
  const features = Array.isArray(payload.features) ? payload.features : [];

  return features
    .map((feature) => {
      const coordinates = feature?.geometry?.coordinates || [];
      const props = feature?.properties || {};
      const lng = Number(coordinates[0]);
      const lat = Number(coordinates[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const displayName = [
        props.name,
        props.street && props.housenumber ? `${props.housenumber} ${props.street}` : props.street,
        props.locality,
        props.district,
        props.city,
        props.postcode,
      ]
        .filter(Boolean)
        .join(', ');

      return {
        lat,
        lng,
        displayName: displayName || query,
        geocodeSource: 'photon',
      };
    })
    .filter(Boolean);
}

async function geocodeDraft(draft) {
  const queries = buildGeocodeQueries(draft);
  const seen = new Set();
  const results = [];
  const providerErrors = [];

  for (const query of queries) {
    try {
      const candidates = await requestPhotonGeocode(query);
      candidates.forEach((item) => {
        const key = `${item.lat}:${item.lng}:${item.displayName}`;
        if (seen.has(key)) return;
        seen.add(key);
        results.push(item);
      });
      if (results.length) break;
    } catch (error) {
      providerErrors.push(error.message);
    }
  }

  if (!results.length && providerErrors.length) {
    throw new Error(providerErrors[providerErrors.length - 1]);
  }

  return results.slice(0, 3);
}

async function preprocessImageForOcr(file) {
  if (typeof document === 'undefined' || !document.createElement) {
    return file;
  }

  const createObjectUrl = URL?.createObjectURL ? URL.createObjectURL.bind(URL) : null;
  const revokeObjectUrl = URL?.revokeObjectURL ? URL.revokeObjectURL.bind(URL) : null;
  if (!createObjectUrl) return file;

  const objectUrl = createObjectUrl(file);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('image-load-failed'));
      img.src = objectUrl;
    });

    const maxDimension = 2200;
    const minWidth = 1600;
    const sourceWidth = Math.max(image.naturalWidth || image.width || 1, 1);
    const sourceHeight = Math.max(image.naturalHeight || image.height || 1, 1);
    const upscaleRatio = sourceWidth < minWidth ? minWidth / sourceWidth : 1;
    const downscaleRatio = Math.max(sourceWidth, sourceHeight) > maxDimension ? maxDimension / Math.max(sourceWidth, sourceHeight) : 1;
    const ratio = Math.min(Math.max(upscaleRatio, downscaleRatio), 2);
    const targetWidth = Math.max(1, Math.round(sourceWidth * ratio));
    const targetHeight = Math.max(1, Math.round(sourceHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return file;

    ctx.filter = 'grayscale(1) contrast(1.35) brightness(1.08)';
    ctx.drawImage(image, 0, 0, targetWidth, targetHeight);
    ctx.filter = 'none';

    return await new Promise((resolve) => {
      canvas.toBlob((blob) => {
        if (!blob) {
          resolve(file);
          return;
        }
        resolve(new File([blob], `${file.name || 'ocr-image'}.preprocessed.png`, {
          type: 'image/png',
          lastModified: Date.now(),
        }));
      }, 'image/png');
    });
  } catch (error) {
    console.warn('OCR preprocessing skipped', error);
    return file;
  } finally {
    if (revokeObjectUrl) revokeObjectUrl(objectUrl);
  }
}

async function runOcr(file) {
  if (!window.Tesseract) {
    throw new Error(t('tesseractLoadError'));
  }

  const preparedImage = await preprocessImageForOcr(file);
  const result = await window.Tesseract.recognize(preparedImage, 'eng');
  return result.data.text;
}

async function handleRunOcr() {
  const [file] = imageUpload.files;
  if (!file) {
    revealStep(ocrStepSection);
    setStatus(t('ocrMissingFile'), 'error');
    return;
  }

  try {
    stopEditingPlace();
    setStepVisibility({ showOcr: true, showReview: true, showSave: false });
    revealStep(reviewStepSection);
    setStatus(t('ocrRunning'));
    runOcrButton.disabled = true;
    await new Promise((resolve) => window.requestAnimationFrame(resolve));
    const rawText = await runOcr(file);
    latestSourceText = rawText.trim();
    const parsed = parseRestaurantFields(rawText);
    latestParsedData = parsed;
    populateForm(parsed);
    renderCandidateList([]);
    setStatus(t('ocrSuccess'), 'success');
    revealStep(reviewStepSection);
  } catch (error) {
    console.error(error);
    setStatus(t('ocrError', { message: error.message }), 'error');
  } finally {
    runOcrButton.disabled = false;
  }
}
async function handlePreview() {
  const draft = readFormDraft();

  if (!draft.address && !draft.name) {
    revealStep(reviewStepSection);
    setStatus(t('candidateSearchNeedInput'), 'error');
    return;
  }

  try {
    previewButton.disabled = true;
    setStatus(t('candidateSearchInProgress'));
    const candidates = await geocodeDraft(draft);
    if (candidates.length) setMapVisible(true);
    renderCandidateList(candidates);
    if (candidates.length) {
      setStepVisibility({ showOcr: true, showReview: true, showSave: true });
      setStatus(t('candidateSearchSuccess'), 'success');
      revealStep(saveStepSection);
    } else {
      setStatus(t('candidateSearchNoResult'), 'error');
    }
  } catch (error) {
    console.error(error);
    setStatus(t('candidateSearchError', { message: error.message }), 'error');
  } finally {
    previewButton.disabled = false;
  }
}

function handleSave() {
  const draft = readFormDraft();
  if (!draft.name) {
    setStatus(t('saveNeedsName'), 'error');
    return;
  }
  if (!selectedGeocodeCandidate) {
    setStatus(t('saveNeedsCandidate'), 'error');
    return;
  }

  const saveTimestamp = Date.now();
  const placeRecord = buildPlaceRecord({
    ...draft,
    cloudPending: true,
    id: editingPlaceId || draft.id,
    lat: selectedGeocodeCandidate.lat,
    lng: selectedGeocodeCandidate.lng,
    geocodeSource: selectedGeocodeCandidate.geocodeSource,
    createdAt: draft.createdAt,
    updatedAt: saveTimestamp,
  });

  const duplicatePlace = findDuplicatePlace(userPlaces, placeRecord);
  if (duplicatePlace) {
    setStatus(t('duplicatePlace', { name: duplicatePlace.name }), 'error');
    return;
  }

  userPlaces = upsertUserPlace(userPlaces, placeRecord).map((place) => normalizePlaceTimestamps(place));
  persistSavedPlaces();
  updateAllPlaces();
  const message = editingPlaceId
    ? t('saveSuccessEdit', { name: placeRecord.name })
    : t('saveSuccessNew', { name: placeRecord.name });
  stopEditingPlace();
  setStatus(message, 'success');

  if (isSupabaseConfigured()) {
    void syncPlacesWithCloud({ announce: true });
  }
}

async function handleSyncNow() {
  await syncPlacesWithCloud({ announce: true });
}

async function init() {
  try {
    try {
      const response = await fetch('./data/restaurants.json');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const places = await response.json();
      seedPlaces = places.map((place) => normalizePlaceTimestamps(place)).filter((place) =>
        !isBlockedPlaceId(place.id) && Number.isFinite(place.lat) && Math.abs(place.lat) <= 90 && Number.isFinite(place.lng) && Math.abs(place.lng) <= 180
      );
    } catch (error) {
      console.error(error);
      seedPlaces = [];
    }
    userPlaces = loadSavedPlaces();
    setStepVisibility({ showOcr: false, showReview: false, showSave: false });
    updateFormMode();
    updateAllPlaces();
  } catch (error) {
    console.error(error);
    placeList.innerHTML = `<li class="place-card">${escapeHtml(t('dataLoadFailed'))}</li>`;
    setStatus(t('initialDataError'), 'error');
    setSyncStatus(t('localDataInitError'), 'error');
    return;
  }

  try {
    await restoreCloudSession();
  } catch (error) {
    console.error(error);
    setSyncStatus(t('syncStatusInitError'), 'error');
  }
}

imageUpload.addEventListener('change', () => {
  const [file] = imageUpload.files;
  selectedFileName.textContent = file ? t('selectedFileChosen', { fileName: file.name }) : t('selectedFileNone');
  latestParsedData = null;
  latestSourceText = '';
  stopEditingPlace();
  if (file) {
    setStepVisibility({ showOcr: true, showReview: false, showSave: false });
    revealStep(ocrStepSection);
  }
});

cancelEditButton.addEventListener('click', () => {
  stopEditingPlace();
  setStatus(t('editModeClosed'));
});

function setMapVisible(visible) {
  mapPanel.hidden = !visible;
  document.querySelector('.app-shell').classList.toggle('is-map-hidden', !visible);
  if (visible) map.invalidateSize();
}

function showView(view, keepMap = false) {
  browseRequest++;
  applyBrowseFilterButton.disabled = false;
  setButtonKey(applyBrowseFilterButton, 'applyBrowse');
  setButtonText(applyBrowseFilterButton, t('applyBrowse'));
  entryGateSection.hidden = view !== 'entry';
  browseSection.hidden = view !== 'browse';
  registerSection.hidden = view !== 'register';
  resultsSection.hidden = true;
  browseSummaryBar.hidden = true;
  browseFilterFormBody.hidden = false;
  clearSelectedPlace();
  browseFilterStatus.hidden = true;
  setMapVisible(keepMap);
  if (view === 'browse') {
    browseSummaryBar.hidden = false;
    browseFilterFormBody.hidden = true;
    resultsSection.hidden = false;
    setMapVisible(true);
    renderPlaces();
  }
}

function setBrowseStatus(key, params = {}, variant = 'default') {
  browseFilterStatus.hidden = false;
  browseFilterStatus.textContent = t(key, params);
  browseFilterStatus.className = `status-message ${variant}`;
}
function setNearbyStatus(key, params, variant) { setBrowseStatus(key, params, variant); }
function setTransitStatus(key, params, variant) { setBrowseStatus(key, params, variant); }
function clearFilters() {
  Object.assign(nearbyState, { active: false, mode: null, origin: null });
  Object.assign(transitState, { active: false, mode: null, origin: null, grid: null, minutes: null });
  Object.assign(travelTimeState, { active: false, origin: null, grid: null, minutes: null });
  transitRouteLayer?.clearLayers();
  travelAreaLayer?.remove();
  travelAreaLayer = null;
}
function updateFilterControls() {
  document.getElementById('filterModeSelect').value = filterMode;
  document.getElementById('originModeSelect').value = originMode;
  document.getElementById('originControlGroup').hidden = filterMode === 'all';
  originHubSelect.hidden = originMode !== 'hub';
  document.getElementById('originHubLabel').hidden = originMode !== 'hub';
  for (const [value, modes] of [['distance-asc', ['radius']], ['duration-asc', ['transit', 'travel']]]) {
    const option = placeSortSelect.querySelector(`option[value="${value}"]`);
    option.disabled = option.hidden = !modes.includes(filterMode);
  }
  if (filterMode === 'all' && ['distance-asc', 'duration-asc'].includes(placeSortSelect.value)) placeSortSelect.value = 'default';
  document.getElementById('radiusOptionsGroup').hidden = filterMode !== 'radius';
  document.getElementById('travelOptionsGroup').hidden = filterMode !== 'travel';
  document.getElementById('transitOptionsGroup').hidden = filterMode !== 'transit';
}
function revealResults(keepFiltersOpen = false) {
  const refining = !browseSummaryBar.hidden;
  const listWasVisible = refining && !resultsSection.hidden;
  resultsSection.hidden = !listWasVisible;
  browseSummaryBar.hidden = false;
  browseFilterFormBody.hidden = !keepFiltersOpen;
  setMapVisible(true);
  renderPlaces();
  if (!refining) mobileScroll(mapPanel);
}
document.getElementById('enterBrowseButton').addEventListener('click', () => showView('browse'));
document.getElementById('enterRegisterButton').addEventListener('click', () => showView('register'));
document.getElementById('switchToBrowseButton').addEventListener('click', () => showView('browse'));
document.getElementById('switchToRegisterButton').addEventListener('click', () => showView('register'));
document.querySelectorAll('.back-to-entry').forEach(button => button.addEventListener('click', () => showView('entry')));
document.getElementById('filterModeSelect').addEventListener('change', event => { filterMode = event.target.value; updateFilterControls(); applyBrowseFilter(true); });
document.getElementById('originModeSelect').addEventListener('change', event => { originMode = event.target.value; updateFilterControls(); if (filterMode !== 'all') applyBrowseFilter(true); });
for (const id of ['originHubSelect', 'nearbyRadiusSelect', 'travelTimeSelect', 'transitModeSelect', 'transitTimeSelect']) {
  document.getElementById(id).addEventListener('change', () => applyBrowseFilter(true));
}
document.getElementById('collapseResultsButton').addEventListener('click', () => { browseRequest++; applyBrowseFilterButton.disabled = false; setButtonKey(applyBrowseFilterButton, 'applyBrowse'); setButtonText(applyBrowseFilterButton, t('applyBrowse')); resultsSection.hidden = true; browseSummaryBar.hidden = true; browseFilterFormBody.hidden = false; clearSelectedPlace(); transitRouteLayer?.clearLayers(); setMapVisible(false); });
toggleFilterBodyButton.addEventListener('click', () => {
  browseFilterFormBody.hidden = !browseFilterFormBody.hidden;
  updateBrowseSummary();
  if (!browseFilterFormBody.hidden) browseFilterFormBody.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
});
toggleResultsListButton.addEventListener('click', () => { resultsSection.hidden = !resultsSection.hidden; updateBrowseSummary(); });
quickFilterSelect.addEventListener('change', () => {
  const value = Number(quickFilterSelect.value);
  if (travelTimeState.active) {
    travelTimeSelect.value = quickFilterSelect.value;
    travelTimeState.maxMinutes = value;
  } else if (transitState.active) {
    transitTimeSelect.value = quickFilterSelect.value;
    transitState.maxMinutes = value;
    transitState.timeLabel = transitTimeSelect.selectedOptions[0].textContent;
  } else if (nearbyState.active) {
    nearbyRadiusSelect.value = quickFilterSelect.value;
    nearbyState.radiusMeters = value;
  } else return;
  renderPlaces();
});
document.getElementById('showAllPlacesButton').addEventListener('click', () => {
  browseRequest++;
  applyBrowseFilterButton.disabled = false;
  setButtonKey(applyBrowseFilterButton, 'applyBrowse');
  setButtonText(applyBrowseFilterButton, t('applyBrowse'));
  filterMode = 'all'; updateFilterControls();
  placeSearchInput.value = ''; placeSortSelect.value = 'default';
  clearFilters(); browseFilterStatus.hidden = true; revealResults();
});
applyBrowseFilterButton.addEventListener('click', () => applyBrowseFilter());
async function applyBrowseFilter(keepFiltersOpen = false) {
  const request = ++browseRequest;
  const mode = filterMode, originChoice = originMode, directMode = transitModeSelect.value;
  browseFilterStatus.hidden = true;
  if (mode === 'all') { applyBrowseFilterButton.disabled = false; setButtonKey(applyBrowseFilterButton, 'applyBrowse'); setButtonText(applyBrowseFilterButton, t('applyBrowse')); clearFilters(); revealResults(keepFiltersOpen); return; }
  applyBrowseFilterButton.disabled = true;
  setButtonKey(applyBrowseFilterButton, 'browseLoading');
  setButtonText(applyBrowseFilterButton, t('browseLoading'));
  setBrowseStatus('browseLoading');
  try {
    let origin;
    if (originChoice === 'gps') {
      if (!navigator.geolocation) throw new Error('location');
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }));
      origin = { lat: position.coords.latitude, lng: position.coords.longitude };
    } else if (originHubSelect.value === 'map-center') {
      const center = mapPanel.hidden ? { lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] } : map.getCenter();
      origin = { lat: center.lat, lng: center.lng };
    } else {
      const [lat, lng] = originHubSelect.value.split(',').map(Number);
      origin = { lat, lng };
    }
    if (request !== browseRequest) return;
    if (mode === 'transit') {
      try {
        transitIndexPromise ||= fetch('./data/transit-sg.json').then(response => { if (!response.ok) throw new Error('transit'); return response.json(); }).then(buildTransitIndex).catch(error => { transitIndexPromise = null; throw error; });
        transitIndex = await transitIndexPromise;
      } catch { throw new Error('transit'); }
    }
    let travelData = null, directArea = null;
    if (mode === 'travel') {
      try { travelData = await loadTravelTimeGrid(origin); }
      catch (error) { throw new Error(error.message === 'travel-origin' ? 'travel-origin' : 'travel-data'); }
    }
    if (mode === 'transit') {
      try { directArea = await loadDirectTransitArea(origin, transitIndex, directMode); }
      catch { directArea = null; }
    }
    if (request !== browseRequest) return;
    clearFilters();
    const originLabel = originChoice === 'gps' ? (currentLanguage === 'ko' ? '현재 위치' : 'My location') : originHubSelect.selectedOptions[0].textContent;
    const autoSort = ['default', 'distance-asc', 'duration-asc'].includes(placeSortSelect.value);
    if (mode === 'radius') {
      Object.assign(nearbyState, { active: true, mode: originChoice, origin, originLabel, radiusMeters: Number(nearbyRadiusSelect.value) });
      if (autoSort) placeSortSelect.value = 'distance-asc';
    } else if (mode === 'travel') {
      Object.assign(travelTimeState, { active: true, origin, originLabel, maxMinutes: Number(travelTimeSelect.value), ...travelData });
      if (autoSort) placeSortSelect.value = 'duration-asc';
    } else {
      Object.assign(transitState, { active: true, mode: originChoice, origin, originLabel, transitLabel: transitModeSelect.selectedOptions[0].textContent, timeLabel: transitTimeSelect.selectedOptions[0].textContent, transitMode: directMode, maxMinutes: Number(transitTimeSelect.value), grid: directArea?.grid || null, minutes: directArea?.minutes || null });
      if (autoSort) placeSortSelect.value = 'duration-asc';
    }
    revealResults(keepFiltersOpen);
  } catch (error) {
    if (request === browseRequest) setBrowseStatus(error.message === 'travel-origin' ? 'travelOriginError' : error.message === 'travel-data' ? 'travelDataError' : error.message === 'transit' ? 'browseTransitError' : 'browseError', {}, 'error');
  } finally {
    if (request === browseRequest) {
      applyBrowseFilterButton.disabled = false;
      setButtonKey(applyBrowseFilterButton, 'applyBrowse');
      setButtonText(applyBrowseFilterButton, t('applyBrowse'));
    }
  }
}

placeSearchInput.addEventListener('input', () => { if (!mapPanel.hidden) renderPlaces(); });
placeSortSelect.addEventListener('change', () => { if (!mapPanel.hidden) renderPlaces(); });
excludeClosedToggle.addEventListener('change', () => { if (!mapPanel.hidden) renderPlaces(); });
runOcrButton.addEventListener('click', handleRunOcr);
previewButton.addEventListener('click', handlePreview);
saveParsedPlaceButton.addEventListener('click', handleSave);
syncNowButton.addEventListener('click', handleSyncNow);
languageToggleButton?.addEventListener('click', () => setLanguage(currentLanguage === 'ko' ? 'en' : 'ko'));

applyTranslations();
setSyncStatus(t('syncStatusConfigHint'));
init();

updateFilterControls();
