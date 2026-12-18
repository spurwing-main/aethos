import { updateDestinationCardFacilityLinks } from './destination-grid.js';

// The Webflow head supplies one Finsweet v1 queue. CMS Load and CMS Filter
// can share a list, but each owns a different render handler.
const loadQueues = new WeakSet();
const filterQueues = new WeakSet();
const loadedLists = new WeakSet();
const filteredLists = new WeakSet();

export function initCmsLoad(_root = document, aethos = window.aethos) {
	const queue = window.fsAttributes ??= [];
	if (loadQueues.has(queue)) return;
	loadQueues.add(queue);
	queue.push(['cmsload', ([list]) => {
		if (!list?.on || loadedLists.has(list)) return;
		loadedLists.add(list);
		list.on('renderitems', () => aethos.helpers.refreshSticky?.());
	}]);
}

export function initCmsFilter(_root = document, aethos = window.aethos) {
	const queue = window.fsAttributes ??= [];
	if (filterQueues.has(queue)) return;
	filterQueues.add(queue);
	queue.push(['cmsfilter', ([filter]) => {
		const list = filter?.listInstance;
		if (!list?.on || filteredLists.has(list)) return;
		filteredLists.add(list);
		list.on('renderitems', items => {
			updateDestinationCardFacilityLinks(filter, items);
			window.dispatchEvent(new CustomEvent('cmsFilterRendered', { detail: { items } }));
			aethos.helpers.refreshSticky?.(true);
		});
	}]);
}
