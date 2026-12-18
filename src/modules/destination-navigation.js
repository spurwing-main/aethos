import { menuUnderline } from '../utils/menu-underline.js';
import { getActiveLink } from '../utils/active-link.js';

const mounted = new WeakSet();

export async function initDestinationNav(root = document, aethos = window.aethos) {
	// only run if this is a destination page
	if (!window.gsap || !window.ScrollTrigger || !aethos.settings.destinationSlug || mounted.has(root)) {
		return;
	}

	// set some constants
	mounted.add(root);
	const topMenu_selector = ".dest-nav_top";
	const bottomMenu_selector = ".dest-nav_bottom";
	const topMenu_underlineWidthProp = "--dest-nav-underline-width";
	const topMenu_underlineOffsetProp = "--dest-nav-underline-offset-x";
	const bottomMenu_underlineWidthProp = "--dest-nav-underline-width-bot";
	const bottomMenu_underlineOffsetProp = "--dest-nav-underline-offset-x-bot";
	const topMenu_listSelector = ".dest-nav_list"; // selector for the list of links in top
	const bottomMenu_listSelector = ".dest-nav_child-list"; // selector for the list of links in bottom
	const topLinkMatchString =
		":not(.w-condition-invisible) > .link-cover:not(.w-condition-invisible):not(.dest-nav_brand-link):not([href='']):not(.is-child)"; //Exclude invisible links and brand link, and empty hrefs, and child links
	const bottomLinkMatchString =
		":not(.w-condition-invisible) > .link-cover:not(.w-condition-invisible):not(.dest-nav_brand-link):not([href=''])"; // Exclude invisible links, brand link, and empty hrefs

	async function fetchDestinationNav(destinationSlug) {
		try {
			aethos.log(`Fetching navigation for destination: ${destinationSlug}`);

			// Fetch the destination-specific page
			const response = await fetch(`/destinations/${destinationSlug}`);
			if (!response.ok) throw new Error("Failed to fetch the destination nav");

			// Parse the response HTML to extract the .dest-nav element
			const responseText = await response.text();
			const tempDiv = document.createElement("div");
			tempDiv.innerHTML = responseText;
			const fetchedNav = tempDiv.querySelector(".dest-nav");

			if (!fetchedNav) throw new Error(".dest-nav element not found in the fetched page");

			aethos.log(`Successfully fetched navigation for destination: ${destinationSlug}`);
			return fetchedNav;
		} catch (error) {
			console.error(`Error fetching navigation: ${error.message}`);
			return null;
		}
	}

	async function setupNavigation() {
		let nav = root.querySelector(".site-header .dest-nav");
		if (!nav) {
			const header = root.querySelector(".dest-header .dest-nav-wrap");
			if (!header) return null;
			nav = await fetchDestinationNav(aethos.settings.destinationSlug);
			if (!nav) return null;
			nav.style.display = "none";
			header.append(nav);
		}
		processNavigation(nav);
		nav.style.display = "";
		// The fetched navigation may contain new listing links.
		aethos.functions.listingLinks();
		return nav;
	}

	function processNavigation(navElement) {
		// Select all nav items within the fetched .dest-nav element
		const navItems = Array.from(navElement.querySelectorAll(".dest-nav_item"));

		// Separate primary and secondary items
		const primaryItems = [];
		const secondaryItems = [];

		navItems.forEach((item) => {
			const level = item.getAttribute("aethos-nav-level");
			const parentId = item.getAttribute("aethos-nav-parent-id");
			const bottomContainer = item.querySelector(".dest-nav_bottom");

			if (!level) {
				// If `aethos-nav-level` is blank, it's a primary item
				primaryItems.push({
					element: item,
					id: item.getAttribute("aethos-nav-id"),
					bottomContainer: bottomContainer,
				});
			} else if (level === "secondary") {
				// If `aethos-nav-level` is 'secondary', it's a secondary item
				secondaryItems.push({
					element: item,
					parentId: parentId || null, // Set to null if empty
				});
			}
		});

		// Reference to the .dest-nav_bottom container within the fetched nav
		const bottomContainer_global = navElement.querySelector(".dest-nav_bottom");

		if (!bottomContainer_global) {
			console.warn(".dest-nav_bottom element not found within the fetched nav");
			return;
		}

		// Process primary items
		primaryItems.forEach((primary) => {
			// Create a container for the secondary links related to this primary
			const childContainer = document.createElement("div");
			childContainer.classList.add("dest-nav_child-list");

			// Assign the primary ID to the child container
			if (primary.id) {
				childContainer.setAttribute("aethos-nav-id", primary.id);
				// aethos.log(
				// 	`Creating child container for primary item with ID: ${primary.id}`
				// );
			}

			// Function to create a clone of the primary item, but without appending it
			function clonePrimary(primary) {
				const clone = primary.element.cloneNode(true);
				const cloneTextEl = clone.querySelector(
					".dest-nav_link-text:not(.w-condition-invisible)",
				);
				cloneTextEl.innerHTML = "All " + cloneTextEl.innerHTML; // append 'All' to clone link text
				clone.classList.add("is-clone");
				primary.clonedElement = clone; // store reference to use later
				primary.cloned = true;
			}

			// Append secondary items that belong to this primary
			secondaryItems.forEach((secondary) => {
				if (secondary.parentId === primary.id) {
					// aethos.log(
					// 	`Appending secondary item to primary item with ID: ${primary.id}`
					// );

					childContainer.appendChild(secondary.element);
					primary.element.setAttribute("aethos-nav-children", "true");

					// Create clone if it hasn't been done yet
					if (!primary.cloned) {
						clonePrimary(primary);
					}
				}
			});

			// Append the clone to the end of the child container, if it exists
			if (primary.cloned && primary.clonedElement) {
				childContainer.appendChild(primary.clonedElement);
			}

			// Append the child container to the .dest-nav_bottom if it has children
			if (childContainer.children.length > 0) {
				primary.bottomContainer.appendChild(childContainer);
				// aethos.log(
				// 	`Child container for primary item with ID: ${primary.id} added to .dest-nav_bottom`
				// );
			}
		});

		// Hide any secondary items with no parent or invalid parent reference
		secondaryItems.forEach((secondary) => {
			if (
				!secondary.parentId ||
				!primaryItems.some((primary) => primary.id === secondary.parentId)
			) {
				// Hide the orphaned secondary link
				secondary.element.style.display = "none";
				console.warn(`Hiding orphaned secondary item with parent ID: ${secondary.parentId}`);
			}
		});

		// open Global Nav from Dest Nav
		const globalNavLink = navElement.querySelector(".dest-nav_link.is-global");
		const globalMenuButton = root.querySelector(".header .nav-btn");
		const destMenuButton = root.querySelector(".header .dest-nav-btn");
		if (globalNavLink && globalMenuButton && destMenuButton) {
			globalNavLink.addEventListener("click", () => {
				destMenuButton.click();
				globalMenuButton.click();
			});
		}

		// when dest menu button is clicked, toggle a class on the <body> so we can keep track
		if (destMenuButton) {
			destMenuButton.addEventListener("click", () =>
				document.body.classList.toggle(aethos.helpers.destNavClass || "dest-nav-open"),
			);
		}
	}

	function setupUnderlines() {
		const menu_top = root.querySelector(topMenu_selector); // top menu
		const menus_bottom = Array.from(root.querySelectorAll(bottomMenu_selector)).filter(
			(menu) => menu.querySelector(".dest-nav_item"),
		); // all bottom menus that actually have links in
		const currentPath = window.location.pathname; // current page path
		let topActiveLink; // active link in top menu

		// Find the active link in the top menu
		const links_top = Array.from(menu_top.querySelectorAll(topLinkMatchString));
		topActiveLink = getActiveLink(links_top, currentPath);
		if (topActiveLink) {
			topActiveLink.classList.add("active");
			menuUnderline(
				menu_top,
				topActiveLink,
				topMenu_underlineWidthProp,
				topMenu_underlineOffsetProp,
				topMenu_listSelector,
				false,
			);
		} else {
			// set offset to a reasonable starting pos
			hoverFallback(menu_top, topMenu_underlineOffsetProp);
		}

		// look for active links in bottom menu
		menus_bottom.forEach((menu) => {
			let links = Array.from(menu.querySelectorAll(bottomLinkMatchString));
			let activeLink = getActiveLink(links, currentPath);

			// if there is an active link in this bottom menu...
			if (activeLink) {
				activeLink.classList.add("active");

				// temporarily show bottom menu so we can add underline correctly
				gsap.set(menu, { display: "grid", autoAlpha: 1 });

				menuUnderline(
					menu,
					activeLink,
					bottomMenu_underlineWidthProp,
					bottomMenu_underlineOffsetProp,
					bottomMenu_listSelector,
					false,
				);

				// rehide bottom menu
				gsap.set(menu, { display: "none", autoAlpha: 0 });

				// Also update the parent active link for the top menu, if available.
				const parentData = getParent(menu);
				if (parentData && parentData.link) {
					topActiveLink = parentData.link;
					topActiveLink.classList.add("active");
					menuUnderline(
						menu_top,
						topActiveLink,
						topMenu_underlineWidthProp,
						topMenu_underlineOffsetProp,
						topMenu_listSelector,
						false,
					);
				}
			}
			// if not, set fallback
			else {
				hoverFallback(menu, bottomMenu_underlineOffsetProp);
			}

			// **Add event listeners for this bottom menu using its own active link**
			addUnderlineEventListeners(menu, activeLink, "bottom", getParent(menu));

			// }
		});

		// now add underline hover behaviour
		addUnderlineEventListeners(menu_top, topActiveLink, "top");
	}

	function getParent(link_or_menu) {
		let parentItem = link_or_menu.closest(".dest-nav_item[aethos-nav-children='true']");
		if (!parentItem) {
			return;
		}
		let parentMenu = parentItem.closest(topMenu_selector); // should be same as menu_top
		if (!parentMenu) {
			return;
		}
		let parentLink = parentItem.querySelector(topLinkMatchString);
		let parent = { link: parentLink, menu: parentMenu };
		return parent;
	}

	function addUnderlineEventListeners(menu, activeLink, type, parent = false) {
		let underlineWidthProp, underlineOffsetProp, listClass;

		if (type === "top") {
			underlineWidthProp = topMenu_underlineWidthProp;
			underlineOffsetProp = topMenu_underlineOffsetProp;
			listClass = topMenu_listSelector;
		} else {
			underlineWidthProp = bottomMenu_underlineWidthProp;
			underlineOffsetProp = bottomMenu_underlineOffsetProp;
			listClass = bottomMenu_listSelector;
		}
		menu.addEventListener("mouseover", (event) => {
			// Only handle events on elements with the class 'link-cover'
			// and for the parent's menu, ignore child items.
			if (
				event.target.classList.contains("link-cover") &&
				!(type === "top" && event.target.classList.contains("is-child"))
			) {
				menuUnderline(menu, event.target, underlineWidthProp, underlineOffsetProp);
			}

			// if we are hovering over a bottom menu, trigger the parent item hover
			if (type === "bottom" && parent && parent.link) {
				menuUnderline(
					parent.menu,
					parent.link,
					topMenu_underlineWidthProp,
					topMenu_underlineOffsetProp,
				);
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
	}

	function hoverFallback(menu, prop) {
		menu.style.setProperty(prop, `${window.innerWidth * 0.5}px`);
	}

	function showSubnavOnHover() {
		const primaryItems = root.querySelectorAll(
			".dest-nav_item[aethos-nav-children='true']", // get primary items with children
		);

		primaryItems.forEach((primaryItem) => {
			const primaryId = primaryItem.getAttribute("aethos-nav-id");

			// Find the corresponding sub-navigation container
			const subnav = primaryItem.querySelector(
				`.dest-nav_child-list[aethos-nav-id="${primaryId}"]`,
			);

			const subnavWrapper = primaryItem.querySelector(".dest-nav_bottom");

			function setupSubnavTimeline() {
				gsap.set(subnav, { overflow: "hidden" });

				var tl = gsap
					.timeline({
						paused: true,
						// reversed: true,
						onReverseComplete: function () {
							gsap.set(subnavWrapper, { autoAlpha: 0 });
						},
					})
					.set(subnavWrapper, { display: "grid", autoAlpha: 1 })
					.fromTo(
						subnav,
						{ autoAlpha: 0, height: 0 },
						{
							autoAlpha: 1,
							height: "auto",
							duration: 0.2,
						},
					)
					.fromTo(
						subnav.querySelectorAll(".dest-nav_link"),
						{ autoAlpha: 0 },
						{
							autoAlpha: 1,
							duration: 0.15,
							stagger: 0.075,
						},
						0,
					);

				return tl;
			}

			if (!subnav || !subnavWrapper) return;
			const media = gsap.matchMedia();
			media.add(`(min-width: ${aethos.breakpoints.tab + 1}px)`, () => {
				const timeline = setupSubnavTimeline();
				const enter = () => timeline.play();
				const leave = () => timeline.reverse();
				primaryItem.addEventListener("mouseenter", enter);
				primaryItem.addEventListener("mouseleave", leave);
				return () => {
					primaryItem.removeEventListener("mouseenter", enter);
					primaryItem.removeEventListener("mouseleave", leave);
				};
			});

			media.add(`(max-width: ${aethos.breakpoints.tab}px)`, () => {
				const timeline = setupSubnavTimeline();
				// Every parent has its own Back button. Ignore clicks bubbling up
				// from the child list, including the cloned "All" link.
				const back = subnavWrapper.querySelector(":scope > .dest-nav_back");
				const close = () => {
					timeline.reverse();
					if (aethos.nav.closeSubnav === close) delete aethos.nav.closeSubnav;
				};
				const toggle = event => {
					if (subnavWrapper.contains(event.target)) return;
					if (aethos.nav.closeSubnav === close) return close();
					aethos.nav.closeSubnav?.();
					aethos.nav.closeSubnav = close;
					timeline.play();
				};
				primaryItem.addEventListener("click", toggle);
				back?.addEventListener("click", close);
				return () => {
					primaryItem.removeEventListener("click", toggle);
					back?.removeEventListener("click", close);
					if (aethos.nav.closeSubnav === close) delete aethos.nav.closeSubnav;
				};
			});
		});
	}

	// Run the setup and animation functions sequentially
	try {
		// Wait for the navigation setup to complete
		const nav = await setupNavigation();
		if (!nav) { mounted.delete(root); return; }

		// refresh scrolltrigger pagewide
		ScrollTrigger.refresh();

		// Add navigation hover effects for top and bottom menus
		root.querySelectorAll(".dest-nav_bottom .link-cover").forEach(link => link.classList.add("is-child"));

		setupUnderlines();

		showSubnavOnHover();

		nav.classList.add("is-ready");
		aethos.log("Destination nav setup complete");
	} catch (error) {
		console.error("Error setting up the destination navigation:", error);
	}
}
