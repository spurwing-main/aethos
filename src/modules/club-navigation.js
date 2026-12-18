import { menuUnderline } from '../utils/menu-underline.js';
import { getActiveLink } from '../utils/active-link.js';

const mounted = new WeakSet();

export function initClubNavHover(root = document, aethos = window.aethos) {
	const menus = root.querySelectorAll(".club-nav");
	const underlineWidthProp = "--club-nav-underline-width";
	const underlineOffsetProp = "--club-nav-underline-offset-x";
	const listClass = ".club-nav_list";

	menus.forEach((menu) => {
		if (mounted.has(menu)) return;
		mounted.add(menu);
		// Find the active link and set the underline position initially
		const links = Array.from(menu.querySelectorAll(".club-nav_item a"));
		const currentPath = window.location.pathname;
		let activeLink = getActiveLink(links, currentPath);

		if (activeLink) {
			activeLink.classList.add("active");
		}

		// Set underline for the active link
		if (activeLink) {
			menuUnderline(
				menu,
				activeLink,
				underlineWidthProp,
				underlineOffsetProp,
				listClass,
				false, // no transition for active link initially
			);
		} else {
			// set offset to a reasonable starting pos
			menu.style.setProperty(underlineOffsetProp, `${window.innerWidth * 0.5}px`);
		}

		menu.addEventListener("mouseover", (event) => {
			if (event.target.classList.contains("club-nav_link-text")) {
				// trigger hover on this item
				menuUnderline(menu, event.target, underlineWidthProp, underlineOffsetProp);
			}
		});

		menu.addEventListener("mouseleave", () => {
			if (activeLink) {
				menuUnderline(menu, activeLink, underlineWidthProp, underlineOffsetProp);
			} else {
				menu.style.setProperty(underlineWidthProp, "0");
			}
		});

		// on window resize, update the underline position
		window.addEventListener("resize", () => {
			if (activeLink) {
				menuUnderline(
					menu,
					activeLink,
					underlineWidthProp,
					underlineOffsetProp,
					listClass,
					false,
				);
			}
		});
	});
}

export function initClubNav(root = document, aethos = window.aethos) {
	// open Global Nav from Club Nav
	const globalNavLink = root.querySelector(".club-nav_item.is-global");
	const globalMenuButton = root.querySelector(".header .nav-btn");
	const clubMenuButton = root.querySelector(".header .club-nav-btn");
	if (!clubMenuButton || mounted.has(clubMenuButton)) return;
	mounted.add(clubMenuButton);
	if (globalNavLink && globalMenuButton) {
		globalNavLink.addEventListener("click", () => {
			clubMenuButton.click(); // close club nav
			globalMenuButton.click(); // open global nav
		});
	}

	// when club menu button is clicked, toggle a class on the <body> so we can keep track
	if (clubMenuButton) {
		clubMenuButton.addEventListener("click", () =>
			document.body.classList.toggle(aethos.helpers.clubNavClass || "club-nav-open"),
		);
	}
}
