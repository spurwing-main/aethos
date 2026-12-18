import { initGsap, initSmoothScroll } from './smooth-scroll.js';
import { initSiteLoader } from './site-loader.js';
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
import { initTranslation } from './translation.js';
import { previewTiquoStyles } from './tiquo-styles.js';
import { initTiquoPages } from './tiquo-pages.js';
import { initTiquoAccount } from './tiquo-account.js';
import { initTiquoProfile } from './tiquo-profile.js';
import { initTiquoListings } from './tiquo-listings.js';
import { initTiquoEvent } from './tiquo-event.js';
import { initMasterBookingModal } from './master-booking-modal.js';
import { startHotelChamp } from './hotelchamp.js';
import { initNavigation } from './navigation.js';
import { initDestinationNav } from './destination-navigation.js';
import { initNavImages } from './nav-images.js';
import { initHeaderReveal } from './header-reveal.js';
import { initNavigationLinks } from './navigation-links.js';
import { initClubNav, initClubNavHover } from './club-navigation.js';
import { initDropdownClose, initBookingToggle } from './booking-controls.js';
import { initLanguageDrawer } from './language-drawer.js';
import { initPageTransition } from './page-transition.js';
import { initNavGridObserver } from './nav-grid.js';
import { initCmsLoad, initCmsFilter } from './cms-events.js';
import { initDateRangePicker } from './date-range-picker.js';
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
import { prepareSite } from './site-setup.js';
import { registerSiteApi } from './site-api.js';
import { initProposalModal } from './proposal-modal.js';
import { initPromoPopup } from './promo-popup.js';

function initSiteSetup(root, aethos) {
	const entryUrl = prepareSite(aethos);
	registerSiteApi(aethos, entryUrl);
}

// Tiquo operates independently of the site's ?all=off switch.
function site(name, init) {
	return {
		name,
		init(root) {
			if (window.aethos.settings.dev?.all) return init(root);
		},
	};
}

// GSAP-backed controls depend on the registered plugins. Independent modules
// such as HotelChamp must still run if the animation vendor is unavailable.
function motion(name, init) {
	return site(name, root => {
		if (window.gsap && window.ScrollTrigger) return init(root);
	});
}

// Navigation, map and listing requests run in the background. Never hold the page reveal
// or the module-ready signal open while waiting for optional remote content.
function background(name, init) {
	return site(name, root => {
		init(root).catch(error => console.error('[site] ' + name + ' did not start.', error));
	});
}

// Webflow's reveal fallback depends on aethosScriptsLoaded staying false if a
// required synchronous step fails. Optional site modules can still initialise.
function required(name, start) {
	return {
		name,
		init(root) {
			const aethos = window.aethos;
			if (start !== initSiteSetup && (!aethos.settings.dev?.all || aethos.boot.requiredFailed)) return;
			try {
				start(root, aethos);
			} catch (error) {
				aethos.boot.requiredFailed = true;
				throw error;
			}
		},
	};
}

export const modules = [
	{ name: 'tiquoStyles', init: () => previewTiquoStyles() },
	{ name: 'tiquoProfile', init: initTiquoProfile },
	{ name: 'tiquoAccount', init: initTiquoAccount },
	{ name: 'tiquoPages', init: initTiquoPages },
	{ name: 'tiquoListings', init: initTiquoListings },
	{ name: 'tiquoEvent', init: initTiquoEvent },
	required('siteSetup', initSiteSetup),
	// Bind booking before GSAP and the intro can run or fail.
	site('masterBookingModal', initMasterBookingModal),
	site('hotelChamp', () => startHotelChamp(window.aethos)),
	required('gsap', initGsap),
	required('smoothScroll', initSmoothScroll),
	required('siteLoader', initSiteLoader),
	motion('navigation', initNavigation),
	background('destinationNavigation', initDestinationNav),
	site('hiddenFormFields', initHiddenFormFields),
	site('handleCMSLoad', initCmsLoad),
	site('handleCMSFilter', initCmsFilter),
	site('initDateRangePicker', initDateRangePicker),
	site('dateRangeFilter', initDateRangeFilter),
	site('hideEmptySections', initEmptySections),
	site('updateDestinationSocials', initDestinationSocials),
	required('translation', initTranslation),
	required('splitText', initSplitText),
	required('splitTextBasic', initSplitTextBasic),
	required('fadeUp', initFadeUp),
	required('staggerIn', initStagger),
	site('customFormSubmit', initCustomFormSubmit),
	site('filterDrawerOpenClose', initFilterDrawer),
	required('hoverTriggers', initHoverTriggers),
	required('arch', initArch),
	required('archShort', initShortArch),
	site('navImages', initNavImages),
	site('loadSliders', initSliders),
	motion('headerReveal', initHeaderReveal),
	required('values', initValues),
	required('articleSticky', initArticleSticky),
	required('journalSticky', initJournalSticky),
	background('map', initMap),
	required('loadHero', initHero),
	background('loadVibes', initListingVibes),
	site('addExperienceFilterLinks', initExperienceFilterLinks),
	site('formatDates', initDateRanges),
	site('dateSuffixes', initDateSuffixes),
	required('clubMemberships', initClubMemberships),
	site('faq', initFaq),
	site('benefits', initBenefits),
	site('listingLinks', initListingLinks),
	required('loadVideos', initVideos),
	site('imageCarousels', initImageCarousels),
	site('cmsCarousels', initCmsCarousels),
	site('galleryText', initGalleryText),
	site('navigationLinks', initNavigationLinks),
	site('retreatOutline', initRetreatOutline),
	site('clubNavHover', initClubNavHover),
	site('dropdownClose', initDropdownClose),
	motion('languageDrawer', initLanguageDrawer),
	site('formSubmissionStyling', initFormSubmissionStyling),
	required('wellTabsUnderline', initWellnessTabs),
	site('membershipBenefits', initMembershipBenefits),
	site('clubNavigation', initClubNav),
	motion('pageTransition', initPageTransition),
	site('updateCopyrightYear', initCopyrightYear),
	motion('navGrid', initNavGridObserver),
	site('bookingToggle', initBookingToggle),
	site('scrollbarWidth', initScrollbarWidth),
	site('updateFooterLinks', initFooterLinks),
	// Give an enquiry opened by the URL priority over a scheduled promotion.
	required('proposalModal', initProposalModal),
	required('promopop', initPromoPopup),
	// Keep Webflow's recovery signal separate from data-modules-ready.
	required('siteReady', (_, aethos) => { aethos.aethosScriptsLoaded = true; }),
];
