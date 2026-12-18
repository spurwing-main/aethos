import { initSmoothScroll, pauseScroll } from './smooth-scroll.js';
import { initSiteLoader, shouldRunSiteLoader } from './site-loader.js';
import { initFadeUp, initStagger } from './reveal.js';
import { initArch, initShortArch } from './arches.js';
import { initHoverTriggers } from './hover-triggers.js';
import { initValues } from './values.js';
import { initArticleSticky, initJournalSticky } from './sticky.js';
import { initHero } from './hero.js';
import { initVideos } from './videos.js';
import { initClubMemberships } from './club-memberships.js';
import { initWellnessTabs } from './wellness-tabs.js';
import { initSplitText, initSplitTextBasic } from './split-text.js';
import { createTranslation } from './translation.js';
import { registerHotelChamp } from './hotelchamp.js';
import { initNavigation } from './navigation.js';
import { initDestinationNav } from './destination-navigation.js';
import { initNavImages } from './nav-images.js';
import { initHeaderReveal, forceShowHeader } from './header-reveal.js';
import { initNavigationLinks } from './navigation-links.js';
import { initClubNav, initClubNavHover } from './club-navigation.js';
import { initBookingToggle, modalClose } from './booking-controls.js';
import { initLanguageDrawer } from './language-drawer.js';
import { initPageTransition } from './page-transition.js';
import { initNavGridObserver } from './nav-grid.js';
import { initCmsLoad, initCmsFilter } from './cms-events.js';
import { updateDestinationCardFacilityLinks, adjustDestinationGridHeight } from './destination-grid.js';
import { initDateRangePicker, dateRangePicker } from './date-range-picker.js';
import { initDateRangeFilter } from './date-range-filter.js';
import { initEmptySections } from './empty-sections.js';
import { initDestinationSocials } from './destination-socials.js';
import { initFilterDrawer } from './filter-drawer.js';
import { initMap } from './map.js';
import { initListingVibes } from './listing-vibes.js';
import { initExperienceFilterLinks } from './experience-filter-links.js';
import { initListingLinks } from './listing-links.js';
import { initSliders } from './sliders.js';
import { initImageCarousels } from './image-carousels.js';
import { initCmsCarousels } from './cms-carousels.js';
import { initGalleryText } from './gallery-text.js';
import { getProp } from '../utils/get-prop.js';
import { initCopyrightYear } from './copyright-year.js';
import { initFooterLinks } from './footer-links.js';
import { initDateRanges, initDateSuffixes } from './date-formatting.js';
import { initHiddenFormFields } from './hidden-form-fields.js';
import { initCustomFormSubmit } from './custom-form-submit.js';
import { initFormSubmissionStyling } from './form-submission-styling.js';
import { initFaq } from './faq.js';
import { initBenefits } from './benefits.js';
import { initRetreatOutline } from './retreat-outline.js';
import { initMembershipBenefits } from './membership-benefits.js';
import { initScrollbarWidth } from './scrollbar-width.js';
import { initProposalModal } from './proposal-modal.js';
import { initPromoPopup } from './promo-popup.js';
import { updateThemeOnStaticPages } from './site-setup.js';
import { lockScrollIOS, unlockScrollIOS } from '../utils/ios-scroll-lock.js';

// Webflow embeds call these methods directly, including after CMS rerenders.
// Bind to the existing namespace without starting components or replacing its objects.
export function registerSiteApi(aethos, hotelChampEntryUrl = window.location.href) {
	aethos.helpers.lockScrollIOS = lockScrollIOS;
	aethos.helpers.unlockScrollIOS = unlockScrollIOS;
	registerHotelChamp(aethos, hotelChampEntryUrl);
	aethos.nav.forceShowHeader = show => forceShowHeader(aethos, show);
	aethos.helpers.getProp = getProp;
	aethos.helpers.pauseScroll = paused => pauseScroll(aethos, paused);
	aethos.helpers.shouldRunSiteLoader = options => shouldRunSiteLoader(aethos, options);
	aethos.translation = createTranslation(aethos);
	aethos.map.init = (root) => initMap(root, aethos);
	window.dateRangePicker = dateRangePicker;
	Object.assign(aethos.anim, {
		smoothScroll: root => initSmoothScroll(root, aethos),
		loader: root => initSiteLoader(root, aethos),
		splitText: root => initSplitText(root, aethos),
		splitTextBasic: root => initSplitTextBasic(root, aethos),
		fadeUp: initFadeUp,
		staggerIn: initStagger,
		HoverTrigger: initHoverTriggers,
		arch: root => initArch(root, aethos),
		arch_short: initShortArch,
		values: root => initValues(root, aethos),
		articleSticky: root => initArticleSticky(root, aethos),
		journalSticky: root => initJournalSticky(root, aethos),
		loadHero: root => initHero(root, aethos),
		clubMemberships: root => initClubMemberships(root, aethos),
		wellTabsUnderline: initWellnessTabs,
		pageTransition: root => initPageTransition(root, aethos),
		headerReveal: root => initHeaderReveal(root, aethos),
		NavImage: initNavImages,
		addClubNavHover: root => initClubNavHover(root, aethos),
		mblLangSlider: root => initLanguageDrawer(root, aethos),
		filterDrawerOpenClose: initFilterDrawer,
		loadSliders: (root) => initSliders(root, aethos),
		carousel(root) {
			initImageCarousels(root);
			initCmsCarousels(root);
			initGalleryText(root, aethos);
		},
		faq: initFaq,
		benefits: initBenefits,
	});
	Object.assign(aethos.functions, {
		proposalModal: root => initProposalModal(root, aethos),
		promopop: root => initPromoPopup(root, aethos),
		updateThemeOnStaticPages: () => updateThemeOnStaticPages(aethos),
		langUpdate: () => aethos.translation.init(),
		loadVideos: root => initVideos(root, aethos),
		nav: root => initNavigation(root, aethos),
		buildDestinationNav: root => initDestinationNav(root, aethos),
		clubNav: root => initClubNav(root, aethos),
		patches: initNavigationLinks,
		modalClose,
		observeNavGridChanges: root => initNavGridObserver(root, aethos),
		observeBookingToggle: root => initBookingToggle(root, aethos),
		handleCMSLoad: (root) => initCmsLoad(root, aethos),
		handleCMSFilter: (root) => initCmsFilter(root, aethos),
		updateDestinationCardFacilityLinks,
		adjustDestinationGridHeight,
		dateRangePicker,
		initDateRangePicker,
		dateRangeFilter: initDateRangeFilter,
		hideEmptySections: initEmptySections,
		updateDestinationSocials: (root) => initDestinationSocials(root, aethos.settings),
		loadVibes: initListingVibes,
		addExperienceFilterLinks: initExperienceFilterLinks,
		listingLinks: (root) => initListingLinks(root, aethos),
		retreatOutline: initRetreatOutline,
		membershipBenefits: initMembershipBenefits,
		updateCopyrightYear: initCopyrightYear,
		updateFooterLinks: initFooterLinks,
		formatDates: initDateRanges,
		dateSuffixes: initDateSuffixes,
		hiddenFormFields: (root) => initHiddenFormFields(root, aethos.settings),
		customFormSubmit: initCustomFormSubmit,
		formSubmissionStyling: initFormSubmissionStyling,
		scrollbarWidth: initScrollbarWidth,
	});
}
