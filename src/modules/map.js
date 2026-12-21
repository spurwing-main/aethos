// Leaflet and the map configuration are supplied by the Webflow page.
const mounts = new WeakMap();

export async function initMap(root = document, aethos = window.aethos) {
	const element = root.querySelector(".map");
	if (element && mounts.has(element)) return mounts.get(element);
	aethos.map.mapElement = element;
	aethos.map.destinations = [];
	if (!element || !window.L) return;
	delete aethos.map.primaryLatLong;
	const destinations = root.querySelectorAll(".map-data");
	if (!destinations.length) return;

	// A second call during a partner request must not initialise Leaflet twice.
	const task = buildMap(destinations, element, aethos);
	mounts.set(element, task);
	try {
		await task;
		aethos.map.map.once("unload", () => mounts.delete(element));
	} catch (error) {
		mounts.delete(element);
		throw error;
	}
}

async function buildMap(destinations, element, aethos) {
	aethos.log("Map found, building...");

	aethos.settings.partnerApiURL =
		"https://aethos-partners.netlify.app/.netlify/functions/partners";

	// Determine theme and tile layer
	const theme = aethos.settings.theme;
	const tileId = aethos.map.tileIds[theme] || aethos.map.tileIds.default;
	const tileLayer = L.tileLayer(
		"https://api.mapbox.com/styles/v1/{id}/tiles/{z}/{x}/{y}?access_token={accessToken}",
		{ id: tileId, accessToken: aethos.map.accessToken },
	);

	// Prepare feature groups
	const aethosLayer = L.featureGroup();
	const partnerLayer = L.featureGroup();

	const primarySlug = element.getAttribute("aethos-map-primary-dest");

	// Popup generator for Aethos locations
	const createPopupFooter = ({ name, slug, link, linkText }) => {
		const hasCustomLink = link?.trim() && linkText?.trim();
		if (!hasCustomLink && !slug) {
			return "";
		}

		const footerLink = hasCustomLink ? link : `/destinations/${slug}/contact`;
		const footerText = hasCustomLink ? linkText : "Contact";
		const ariaLabel = hasCustomLink ? `${linkText} Aethos ${name}` : `Contact Aethos ${name}`;
		let externalLinkAttributes = "";

		if (hasCustomLink) {
			try {
				const linkUrl = new URL(link, window.location.href);
				if (
					["http:", "https:"].includes(linkUrl.protocol) &&
					linkUrl.origin !== window.location.origin
				) {
					externalLinkAttributes = ' target="_blank" rel="noopener noreferrer"';
				}
			} catch (error) {
				aethos.log("Invalid map link:", link);
			}
		}

		return `<a class="popup_footer" href="${footerLink}" aria-label="${ariaLabel}"${externalLinkAttributes}>
          <div class="button-text-xs">${footerText}</div>
          <div class="popup_icon">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" class="icon">
              <path d="M20.9939 11.9938L13.5689 19.9876L13.0001 19.3752L19.8563 11.9938L13.0001 4.61234L13.5689 4L20.9939 11.9938Z" fill="currentColor"/>
              <path d="M20.547 11.5574L20.5471 11.5946V12.3879L3 12.3878L3.00001 11.5574L20.547 11.5574Z" fill="currentColor"/>
            </svg>
          </div>
        </a>`;
	};

	const createPopupContent = ({ imageUrl, address, name, slug, link, linkText }) => `
    <div class="popup">
      <div class="popup_media"><img src="${imageUrl}" alt="${name}" class="img-cover"></div>
      <div class="popup_content">
        <div class="popup_header"><div class="label-heading">${name}</div></div>
        <div class="popup_body"><div class="body-xxs">${address}</div></div>
        ${createPopupFooter({ name, slug, link, linkText })}
      </div>
    </div>
  `;

	// Shared marker configurations
	const defaultConfig = { radius: 7, fillOpacity: 1 };
	const partnerConfig = { ...defaultConfig, fillColor: "#000", color: null };
	// Leaflet creates marker elements when their layer is added to the map.
	// Name image pins and SVG circles from the same location data as the popup.
	const labelMarker = (marker, name) => {
		const activate = (event) => {
			if (event.key !== "Enter" && event.key !== " ") return;
			event.preventDefault();
			event.stopPropagation();
			marker.openPopup();
		};
		marker.on("add", () => {
			const element = marker.getElement();
			if (!element) return;
			element.setAttribute("aria-label", `Show details for ${name}`);
			// Leaflet already supplies image-pin keyboard behaviour; SVG paths need it.
			if (element.tagName.toLowerCase() === "path") {
				element.setAttribute("role", "button");
				element.setAttribute("tabindex", "0");
				element.addEventListener("keydown", activate);
			}
		});
	};

	// Add Aethos locations from DOM
	destinations.forEach((destEl) => {
		const parts = destEl.getAttribute("aethos-dest-latlong")?.split(",") ?? [];
		const [lat, long] = parts.map((part) => Number(part.trim() || NaN));
		const destination = { lat, long };
		const hasCombinedCoordinates = parts.length === 2 && Math.abs(lat) <= 90 && Math.abs(long) <= 180;
		if (!hasCombinedCoordinates) {
			destination.lat = parseFloat(destEl.getAttribute("aethos-dest-lat"));
			destination.long = parseFloat(destEl.getAttribute("aethos-dest-long"));
			if (!destination.lat || !destination.long) {
				return;
			}
		}
		destination.name = destEl.getAttribute("aethos-dest-name");
		const markerName = destination.name?.trim() || `${destination.lat}, ${destination.long}`;
		destination.address = destEl.getAttribute("aethos-dest-address");
		destination.imgSrc = destEl.getAttribute("aethos-dest-img");
		destination.theme = destEl.getAttribute("aethos-dest-theme") || "default";
		destination.slug = destEl.getAttribute("aethos-dest-slug");
		destination.mapLink = destEl.getAttribute("aethos-map-link");
		destination.mapLinkText = destEl.getAttribute("aethos-map-link-text");
		destination.themeColor = aethos.themes[destination.theme.toLowerCase()]?.dark || "#000"; // Default to black if theme is undefined

		// choose the primary destination
		if (primarySlug && primarySlug == destination.slug) {
			destination.isPrimary = true;
			aethos.map.primaryLatLong = [destination.lat, destination.long]; // so we know to focus map
		}

		if (theme === "club") {
			// Use custom icon for partner clubs
			// White circle + logo via CSS classes
			// const aethosIcon = L.divIcon({ className: "aethos-club-marker" });

			// custom icon
			var aethosIcon = L.icon({
				iconUrl:
					"https://cdn.prod.website-files.com/668fecec73afd3045d3dc567/68359395137805feff54e043_club-aethos-icon.svg",
				iconSize: [16, 16],
				iconAnchor: [8, 8],
				//popupAnchor: [0, -12],
			});

			destination.marker = L.marker([destination.lat, destination.long], {
				icon: aethosIcon,
				alt: markerName,
			});
		} else {
			// Themed circleMarker
			// const color = aethos.themes[data.themeKey.toLowerCase()]?.dark || "#000";
			const cfg = {
				...defaultConfig,
				fillColor: destination.themeColor,
				color: destination.themeColor,
			};
			destination.marker = L.circleMarker([destination.lat, destination.long], cfg);
		}

		labelMarker(destination.marker, markerName);
		destination.marker.bindPopup(
			createPopupContent({
				imageUrl: destination.imgSrc,
				address: destination.address,
				name: destination.name,
				slug: destination.slug,
				link: destination.mapLink,
				linkText: destination.mapLinkText,
			}),
			{ maxWidth: 300 },
		);

		aethosLayer.addLayer(destination.marker);
		aethos.map.destinations.push(destination);
	});

	// On club pages: fetch and add Partner Clubs
	if (theme === "club") {
		try {
			const response = await fetch(aethos.settings.partnerApiURL, { mode: "cors" }); // fetch partner club items via custom proxy

			const json = await response.json();
			const partners = Array.isArray(json.data) ? json.data : [];

			partners.forEach((item) => {
				const loc = item?.location;
				if (!loc?.latitude || !loc.longitude) return;

				const marker = L.circleMarker([loc.latitude, loc.longitude], partnerConfig);
				labelMarker(marker, loc.location_name?.trim() || `${loc.latitude}, ${loc.longitude}`);
				const popupHtml = `
          <div class="popup is-partner">
            <div class="popup_header is-partner">
			<div class="label-heading">${loc.location_name}</div>
		</div>
            <div class="popup_body is-partner"><div class="body-xxs">${
						loc.city_country || loc.country_name
					}</div></div>
          </div>
        `;
				marker.bindPopup(popupHtml, { maxWidth: 250 });
				partnerLayer.addLayer(marker);
			});
		} catch (err) {
			aethos.log("Error loading Partner Clubs:", err);
		}
	}

	// Initialize the map instance with conditional partnerLayer inclusion
	const initialLayers = [tileLayer, aethosLayer];
	if (theme === "club") initialLayers.push(partnerLayer);

	aethos.map.map = L.map(element, {
		attributionControl: false,
		scrollWheelZoom: false,
		center: [0, 0],
		zoom: 0,
		layers: initialLayers,
		// worldCopyJump: true, // Disable world copy jump - not require as we are using maxBoundsViscosity
		maxBounds: [
			// southWest corner
			[-85.05112878, -180],
			// northEast corner
			[85.05112878, 180],
		],
		maxBoundsViscosity: 1.0, // Prevent map from panning outside bounds
	});

	// Fit or center map
	if (aethos.map.primaryLatLong) {
		aethos.map.map.setView(aethos.map.primaryLatLong, 11);
	} else {
		const bounds = aethosLayer.getBounds();
		if (theme === "club" && partnerLayer.getBounds().isValid()) {
			bounds.extend(partnerLayer.getBounds());
		}
		if (bounds.isValid()) aethos.map.map.fitBounds(bounds);
	}

	if (theme === "club") element.style.backgroundColor = "#434342";
}
