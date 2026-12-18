import { menuUnderline } from '../utils/menu-underline.js';

let nextId = 0;

export function initMembershipBenefits(root = document) {
	root.querySelectorAll(".membership-benefits").forEach((section) => {
		const menu = section.querySelector(".membership-benefits_tabs");
		const content = section.querySelector(".membership-benefits_content");
		const panels = Array.from(section.querySelectorAll(".membership-benefits_panel"));
		const names = panels.map(panel => panel.querySelector(".membership-benefits_name")?.textContent.trim());
		if (!menu || !content || !panels.length || names.some(name => !name) || section.classList.contains("is-ready")) return;

		const prefix = "membership-benefits-" + nextId++;
		const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
		let selected = -1;
		let visible = -1;
		let fade;
		const tabs = panels.map((panel, index) => {
			const tab = document.createElement("button");
			tab.type = "button";
			tab.textContent = names[index];
			tab.id = prefix + "-tab-" + index;
			panel.id = prefix + "-panel-" + index;
			tab.setAttribute("role", "tab");
			tab.setAttribute("aria-controls", panel.id);
			panel.setAttribute("role", "tabpanel");
			panel.setAttribute("aria-labelledby", tab.id);
			panel.tabIndex = 0;
			tab.addEventListener("click", () => select(index));
			tab.addEventListener("keydown", event => {
				let next;
				switch (event.key) {
					case "ArrowRight": next = (index + 1) % panels.length; break;
					case "ArrowLeft": next = (index + panels.length - 1) % panels.length; break;
					case "Home": next = 0; break;
					case "End": next = panels.length - 1; break;
					default: return;
				}
				event.preventDefault();
				select(next);
				tabs[next].focus();
			});
			menu.append(tab);
			return tab;
		});

		function updateUnderline() {
			menuUnderline(menu, tabs[selected], "--line-width", "--line-left");
		}

		function showPanel(index) {
			panels.forEach((panel, i) => {
				panel.hidden = i !== index;
			});
			visible = index;
		}

		function select(index) {
			if (index === selected) return;
			selected = index;
			tabs.forEach((tab, i) => {
				tab.setAttribute("aria-selected", String(i === index));
				tab.tabIndex = i === index ? 0 : -1;
			});
			updateUnderline();

			const opacity = fade ? Number(getComputedStyle(content).opacity) : 1;
			if (fade) {
				fade.onfinish = null;
				fade.cancel();
				fade = null;
			}
			if (visible < 0 || reducedMotion.matches || !content.animate) {
				showPanel(index);
				return;
			}

			function fadeIn(from) {
				fade = content.animate([{ opacity: from }, { opacity: 1 }], {
					duration: 160, easing: "ease-out",
				});
				fade.onfinish = () => { fade = null; };
			}
			if (index === visible) {
				fadeIn(opacity);
				return;
			}
			fade = content.animate([{ opacity }, { opacity: 0 }], {
				duration: 100, easing: "ease-in", fill: "forwards",
			});
			fade.onfinish = () => {
				fade.cancel();
				showPanel(index);
				fadeIn(0);
			};
		}

		menu.setAttribute("role", "tablist");
		menu.setAttribute("aria-label", "Membership tiers");
		section.classList.add("is-ready");
		select(0);
		const observer = new ResizeObserver(updateUnderline);
		tabs.forEach(tab => observer.observe(tab));
	});
}
